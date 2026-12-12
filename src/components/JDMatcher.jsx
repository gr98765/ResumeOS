// JDMatcher.jsx — Paste a JD and see how well the resume matches
// Used on the Recruiter view — honest scoring, not inflated

import { useState } from "react";
import { jdMatch, JD_MIN_CHARS, JD_MAX_CHARS } from "../groq.js";
import { color, font, radius, space, status, text, ui, disabled } from "../theme.js";
import { keywordChips, experienceSummary } from "../utils/jdVerify.js";

export default function JDMatcher({ resumeData }) {
  const [jd, setJd] = useState("");
  const [state, setState] = useState("idle");
  const [result, setResult] = useState(null);
  const [errorMsg, setError] = useState("");

  const jdLength = jd.trim().length;
  const jdTooShort = jdLength < JD_MIN_CHARS;

  async function handleMatch() {
    if (jdTooShort) return;
    setState("loading");
    try {
      const data = await jdMatch(resumeData, jd);
      setResult(data);
      setState("done");
    } catch (err) {
      setError(err.message);
      setState("error");
    }
  }

  const tone = result
    ? result.overallMatch >= 70 ? status.strong
      : result.overallMatch >= 45 ? status.weak
        : status.critical
    : status.strong;

  const firstName = resumeData.name?.split(" ")[0] || "the candidate";

  // Everything below comes from code checks on the verified requirements
  const reqs = result?.requirements || [];
  const chips = result ? keywordChips(reqs, resumeData) : [];
  const withChips = reqs.map((r, i) => ({ ...r, chips: chips[i] }));
  const met = withChips.filter((r) => r.status === "met");
  const partial = withChips.filter((r) => r.status === "partial");
  const gaps = withChips.filter((r) => r.status === "missing");
  const seniority = result
    ? `${result.requiredYears ? `JD asks for ${result.requiredYears}+ years. ` : ""}Resume shows: ${experienceSummary(resumeData)}.`
    : "";

  return (
    <section style={{ ...ui.card, ...ui.stack(space.lg) }} aria-label="Job description match">
      <div style={ui.stack(space.xs)}>
        <h2 style={text.h2}>Job description match</h2>
        <p style={text.small}>Paste a job description to see how well {firstName}'s resume lines up.</p>
      </div>

      {/* Input area */}
      {state !== "done" && (
        <div style={ui.stack(space.sm)}>
          <textarea
            aria-label="Job description"
            style={{ ...ui.input, resize: "vertical", minHeight: 120 }}
            value={jd}
            onChange={e => setJd(e.target.value.slice(0, JD_MAX_CHARS))}
            maxLength={JD_MAX_CHARS}
            placeholder="Paste the full job description here…"
            rows={5}
            disabled={state === "loading"}
          />
          <div style={styles.charCount}>
            {jd.length}/{JD_MAX_CHARS} characters
            {jdTooShort && ` · at least ${JD_MIN_CHARS} needed`}
          </div>
          <div>
            <button
              style={{ ...ui.buttonPrimary, ...disabled(jdTooShort || state === "loading") }}
              onClick={handleMatch}
              disabled={jdTooShort || state === "loading"}
            >
              {state === "loading" ? "Comparing…" : "Compare with resume"}
            </button>
          </div>

          {state === "loading" && (
            <div style={{ ...ui.stack(space.sm), marginTop: space.sm }} aria-busy="true">
              <p style={text.small} role="status">Comparing the resume with the job description…</p>
              <div style={ui.skeleton(32, 80)} />
              <div style={ui.skeleton(12, "90%")} />
              <div style={ui.skeleton(12, "70%")} />
            </div>
          )}

          {state === "error" && (
            <div style={{ ...ui.errorBox, ...styles.errorRow }} role="alert">
              <span>{errorMsg}</span>
              <button style={{ ...ui.buttonSecondary, ...disabled(jdTooShort) }} onClick={handleMatch} disabled={jdTooShort}>Retry</button>
            </div>
          )}
        </div>
      )}

      {/* Results */}
      {state === "done" && result && (
        <div style={ui.stack(space.lg)}>
          <div style={styles.scoreRow}>
            <div style={styles.bigScore}>
              {result.overallMatch}<span style={styles.pct}>%</span>
            </div>
            <span style={{ ...text.h3, color: tone.fg }}>
              {result.overallMatch >= 70 ? "Strong match" : result.overallMatch >= 45 ? "Partial match" : "Weak match"}
            </span>
          </div>

          {result.verdict && <p style={text.body}>{result.verdict}</p>}
          <p style={text.body}><span style={{ color: color.inkMuted }}>Seniority check:</span> {seniority}</p>
          <p style={styles.caption}>
            AI-generated estimate based on semantic comparison, not a guarantee.
          </p>

          {reqs.length === 0 && (
            <p style={text.muted}>No requirements could be read from this job description. Try pasting the full posting.</p>
          )}

          {result.standoutPoints?.length > 0 && (
            <Group title="Stand-out points">
              <ul style={styles.list}>
                {result.standoutPoints.map((s, i) => <li key={i} style={text.body}>{s}</li>)}
              </ul>
            </Group>
          )}

          {met.length > 0 && (
            <Group title="Strong matches" accent={status.strong.fg}>
              {met.map((r, i) => <Requirement key={i} r={r} />)}
            </Group>
          )}

          {partial.length > 0 && (
            <Group title="Partial matches" accent={status.weak.fg}>
              {partial.map((r, i) => <Requirement key={i} r={r} />)}
            </Group>
          )}

          {gaps.length > 0 && (
            <Group title="Gaps" accent={status.critical.fg}>
              {gaps.map((r, i) => <Requirement key={i} r={r} isGap />)}
            </Group>
          )}

          {result.interviewFocus?.length > 0 && (
            <Group title="Interview focus areas">
              <ul style={styles.list}>
                {result.interviewFocus.map((f, i) => <li key={i} style={text.body}>{f}</li>)}
              </ul>
            </Group>
          )}

          <div>
            <button style={ui.buttonSecondary} onClick={() => { setState("idle"); setJd(""); setResult(null); }}>
              Try a different job description
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function Group({ title, accent, children }) {
  return (
    <div style={{ ...styles.group, borderLeftColor: accent || color.border }}>
      <h3 style={{ ...text.h3, marginBottom: space.sm }}>{title}</h3>
      <div style={ui.stack(space.md)}>{children}</div>
    </div>
  );
}

// One requirement: name, priority, evidence + source, keyword chips, unverified tag
function Requirement({ r, isGap = false }) {
  const unverified = r.flags?.includes("unverified");
  const matched = r.chips?.matched || [];
  const missing = r.chips?.missing || [];
  return (
    <div style={ui.stack(space.xs)}>
      <div style={styles.reqHead}>
        <span style={{ ...text.body, fontWeight: 500 }}>{r.requirement}</span>
        <span style={ui.badge(r.priority === "must" ? (isGap ? status.critical : { fg: color.ink, bg: color.surfaceMuted }) : { fg: color.inkMuted, bg: color.surfaceMuted })}>
          {r.priority === "must" ? "must-have" : "nice-to-have"}
        </span>
        {unverified && <span style={styles.unverified}>Unverified, treated as missing</span>}
      </div>

      {r.evidence && (
        <p style={styles.evidence}>
          “{r.evidence}”
          {r.evidenceSource && <span style={styles.source}> · {r.evidenceSource}</span>}
        </p>
      )}

      {!isGap && matched.length > 0 && (
        <div style={styles.chips}>
          {matched.map((k) => <span key={k} style={styles.chipMatched}>{k}</span>)}
        </div>
      )}

      {isGap && missing.length > 0 && (
        <div style={styles.chips} aria-label="Keywords not found in the resume">
          {missing.map((k) => <span key={k} style={styles.chipMissing}>{k}</span>)}
        </div>
      )}
    </div>
  );
}

const styles = {
  charCount: { fontFamily: font.mono, fontSize: 12, color: color.inkSubtle },
  errorRow: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: space.md, flexWrap: "wrap" },
  scoreRow: { display: "flex", alignItems: "center", gap: space.lg, flexWrap: "wrap" },
  bigScore: { fontFamily: font.display, fontSize: 56, fontWeight: 600, lineHeight: 1, color: color.ink, fontVariantNumeric: "tabular-nums" },
  pct: { fontFamily: font.mono, fontSize: 20, color: color.inkSubtle, marginLeft: 2 },
  caption: { ...text.small, fontStyle: "italic" },
  group: { borderLeft: "3px solid", paddingLeft: space.md, borderRadius: radius.sm / 4 },
  list: { margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: space.xs },
  reqHead: { display: "flex", alignItems: "center", gap: space.sm, flexWrap: "wrap" },
  evidence: { ...text.small, color: color.inkMuted, margin: 0, overflowWrap: "anywhere" },
  source: { color: color.inkMuted, fontStyle: "normal", fontWeight: 500 },
  chips: { display: "flex", flexWrap: "wrap", gap: space.xs },
  chipMatched: {
    fontFamily: font.mono, fontSize: 12, color: color.strong, background: color.strongSoft,
    borderRadius: radius.pill, padding: "1px 8px",
  },
  chipMissing: {
    fontFamily: font.mono, fontSize: 12, color: color.inkMuted, background: "transparent",
    border: `1px dashed ${color.borderStrong}`, borderRadius: radius.pill, padding: "0 8px",
  },
  unverified: {
    fontFamily: font.mono, fontSize: 11, color: color.weak, border: `1px solid ${color.weak}`,
    borderRadius: radius.pill, padding: "0 8px",
  },
};
