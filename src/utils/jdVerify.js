// jdVerify.js: pure, code-only checks on the AI's JD match output. No AI calls here.
import { mentionsSkill } from "./skillGraph.js";

// ── Resume text

// One lowercase string from the summary, skills, experience bullets and projects.
export function resumeText(resumeData = {}) {
    const parts = [
        resumeData.summary,
        ...(resumeData.skills || []),
        ...(resumeData.experience || []).flatMap((e) => e.bullets || []),
        ...(resumeData.projects || []).flatMap((p) => [p.name, p.description, ...(p.tech || [])]),
    ];
    return parts.filter(Boolean).join(" \n ").toLowerCase().replace(/\s+/g, " ").trim();
}

// Lowercase, keep letters/digits and the symbols that matter in tech names (+ #), collapse the rest.
const normalise = (s) =>
    String(s || "").toLowerCase().replace(/[^a-z0-9+#]+/g, " ").replace(/\s+/g, " ").trim();

// ── Evidence

// True if the quote appears in the text, or if at least 70% of its 4+ letter words do.
export function evidenceFound(quote, text) {
    const q = normalise(quote);
    const t = normalise(text);
    if (!q || !t) return false;
    if (` ${t} `.includes(` ${q} `) || t.includes(q)) return true;

    const words = q.split(" ").filter((w) => w.replace(/[^a-z]/g, "").length >= 4);
    if (words.length === 0) return false;
    const textWords = new Set(t.split(" "));
    const hits = words.filter((w) => textWords.has(w)).length;
    return hits / words.length >= 0.7;
}

// Downgrade "met"/"partial" requirements whose evidence is not in the resume.
export function verifyRequirements(requirements = [], resumeData = {}) {
    const text = resumeText(resumeData);
    return requirements.map((r) => {
        const claimsEvidence = r.status === "met" || r.status === "partial";
        if (claimsEvidence && !evidenceFound(r.evidence, text)) {
            return {
                ...r,
                status: "missing",
                evidence: null,
                evidenceSource: null,
                flags: [...(r.flags || []), "unverified"],
            };
        }
        return r;
    });
}

// ── Score and verdict (computed here, never by the AI)

const PRIORITY_WEIGHT = { must: 2, nice: 1 };
const STATUS_VALUE = { met: 1, partial: 0.5, missing: 0 };

// Weighted share of requirements met: must-haves count double, partial counts half. 0-100.
export function matchScore(requirements = []) {
    let earned = 0;
    let possible = 0;
    for (const r of requirements) {
        const w = PRIORITY_WEIGHT[r.priority] ?? PRIORITY_WEIGHT.nice;
        possible += w;
        earned += w * (STATUS_VALUE[r.status] ?? 0);
    }
    return possible === 0 ? 0 : Math.round((earned / possible) * 100);
}

export function matchVerdict(requirements = [], score = matchScore(requirements)) {
    const must = requirements.filter((r) => r.priority === "must");
    const mustMet = must.filter((r) => r.status === "met").length;
    const band = score >= 70 ? "Strong match" : score >= 45 ? "Partial match" : "Weak match";
    if (must.length === 0) return `${band}.`;
    return `${band}. ${mustMet} of ${must.length} must-have requirements met.`;
}

// ── Keywords (checked against the resume by code, never taken from the AI)

export function keywordChips(requirements = [], resumeData = {}) {
    const text = resumeText(resumeData);
    return requirements.map((r) => {
        const matched = [];
        const missing = [];
        for (const k of r.keywords || []) {
            const kw = String(k || "").trim();
            if (!kw) continue;
            (mentionsSkill(text, kw) ? matched : missing).push(kw);
        }
        return { matched, missing };
    });
}

// ── Experience length from the "duration" strings in resumeData.experience

const MONTHS = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};
const PRESENT = /^(present|current|now|today|ongoing)$/i;

// Parse one side of a range: "Jan 2022", "January 2022", "01/2022", "2022-01", "2022", "Present".
// Returns a month index (year * 12 + month - 1) or null.
function parseDatePart(raw, isEnd, now) {
    const s = String(raw || "").trim().toLowerCase().replace(/[.,]/g, " ").replace(/\s+/g, " ").trim();
    if (!s) return null;
    if (PRESENT.test(s)) return now.getFullYear() * 12 + now.getMonth();

    let m = s.match(/^([a-z]+) (\d{4})$/);
    if (m && MONTHS[m[1].slice(0, 4)] !== undefined) return Number(m[2]) * 12 + MONTHS[m[1].slice(0, 4)] - 1;
    if (m && MONTHS[m[1].slice(0, 3)] !== undefined) return Number(m[2]) * 12 + MONTHS[m[1].slice(0, 3)] - 1;

    m = s.match(/^(\d{1,2})\/(\d{4})$/);
    if (m && +m[1] >= 1 && +m[1] <= 12) return Number(m[2]) * 12 + Number(m[1]) - 1;

    m = s.match(/^(\d{4})-(\d{1,2})$/);
    if (m && +m[2] >= 1 && +m[2] <= 12) return Number(m[1]) * 12 + Number(m[2]) - 1;

    m = s.match(/^(\d{4})$/);
    if (m) return Number(m[1]) * 12 + (isEnd ? 11 : 0); // year only: Jan to Dec

    return null;
}

// "Jan 2022 - Mar 2023" -> [start, end] month indexes, or null if it cannot be parsed.
export function parseDuration(duration, now = new Date()) {
    const parts = String(duration || "").split(/\s*(?:–|—|-|\bto\b)\s*/i).filter(Boolean);
    if (parts.length !== 2) return null;
    const start = parseDatePart(parts[0], false, now);
    const end = parseDatePart(parts[1], true, now);
    if (start === null || end === null || end < start) return null;
    return [start, end];
}

const isInternship = (exp) =>
    /\bintern(ship)?s?\b/i.test(exp?.title || "") || exp?.type === "internship";

// Total months covered by a set of [start, end] ranges, counting overlaps once.
function coveredMonths(ranges) {
    const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
    let total = 0;
    let cur = null;
    for (const [s, e] of sorted) {
        if (!cur || s > cur[1] + 1) {
            if (cur) total += cur[1] - cur[0] + 1;
            cur = [s, e];
        } else {
            cur[1] = Math.max(cur[1], e);
        }
    }
    if (cur) total += cur[1] - cur[0] + 1;
    return total;
}

export function formatMonths(total) {
    const years = Math.floor(total / 12);
    const months = total % 12;
    const y = years ? `${years} ${years === 1 ? "year" : "years"}` : "";
    const m = months ? `${months} ${months === 1 ? "month" : "months"}` : "";
    return [y, m].filter(Boolean).join(" ") || "0 months";
}

export function experienceSummary(resumeData = {}, now = new Date()) {
    const intern = [];
    const fullTime = [];
    for (const exp of resumeData.experience || []) {
        const range = parseDuration(exp.duration, now);
        if (!range) continue;
        (isInternship(exp) ? intern : fullTime).push(range);
    }
    if (intern.length === 0 && fullTime.length === 0) return "Duration not stated in resume";

    const parts = [];
    if (intern.length) parts.push(`${formatMonths(coveredMonths(intern))} internship`);
    if (fullTime.length) parts.push(`${formatMonths(coveredMonths(fullTime))} full-time`);
    return parts.join(" + ");
}
