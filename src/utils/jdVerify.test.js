import { describe, it, expect } from "vitest";
import {
    resumeText,
    evidenceFound,
    verifyRequirements,
    keywordChips,
    experienceSummary,
    matchScore,
    matchVerdict,
    parseDuration,
} from "./jdVerify.js";

const resume = {
    summary: "Data engineer who builds pipelines.",
    skills: ["Python", "React", "SQL"],
    experience: [
        {
            title: "Data Engineer",
            company: "Acme",
            duration: "Jan 2023 - Feb 2024",
            bullets: ["Built Airflow pipelines processing 2M daily events in Python", "Reduced warehouse costs by 30% with dbt models"],
        },
    ],
    projects: [{ name: "Dashboard", description: "Realtime metrics dashboard", tech: ["React", "D3"] }],
};

const NOW = new Date(2025, 0, 15); // Jan 2025, for "Present"

describe("resumeText", () => {
    it("joins summary, skills, bullets and projects in lowercase", () => {
        const t = resumeText(resume);
        expect(t).toContain("data engineer who builds pipelines");
        expect(t).toContain("airflow pipelines");
        expect(t).toContain("realtime metrics dashboard");
        expect(t).toBe(t.toLowerCase());
    });
});

describe("evidenceFound", () => {
    const text = resumeText(resume);

    it("finds an exact quote, ignoring case and punctuation", () => {
        expect(evidenceFound("Built Airflow pipelines processing 2M daily events in Python.", text)).toBe(true);
    });

    it("accepts a partial quote when at least 70% of its 4+ letter words appear", () => {
        // built, airflow, pipelines, processing, events present; "kafka" absent -> 5/6 = 83%
        expect(evidenceFound("Built Kafka and Airflow pipelines processing events", text)).toBe(true);
    });

    it("rejects a quote below 70% word overlap", () => {
        // only "pipelines" of 4 long words -> 25%
        expect(evidenceFound("Managed Kubernetes clusters pipelines", text)).toBe(false);
    });

    it("rejects an absent or empty quote", () => {
        expect(evidenceFound("Led a team of twelve mobile developers", text)).toBe(false);
        expect(evidenceFound("", text)).toBe(false);
        expect(evidenceFound(null, text)).toBe(false);
    });
});

describe("verifyRequirements", () => {
    it("downgrades an unverified 'met' to missing and flags it", () => {
        const [r] = verifyRequirements(
            [{ requirement: "Kubernetes", priority: "must", status: "met", evidence: "Ran Kubernetes clusters at scale", evidenceSource: "Acme" }],
            resume
        );
        expect(r.status).toBe("missing");
        expect(r.evidence).toBeNull();
        expect(r.evidenceSource).toBeNull();
        expect(r.flags).toContain("unverified");
    });

    it("keeps verified requirements and leaves 'missing' alone", () => {
        const out = verifyRequirements(
            [
                { requirement: "Python", priority: "must", status: "met", evidence: "pipelines processing 2M daily events in Python" },
                { requirement: "Go", priority: "nice", status: "missing", evidence: null },
            ],
            resume
        );
        expect(out[0].status).toBe("met");
        expect(out[0].flags).toBeUndefined();
        expect(out[1].status).toBe("missing");
        expect(out[1].flags).toBeUndefined();
    });

    it("lowers the computed score when a claim is unverified", () => {
        const claimed = [
            { requirement: "Python", priority: "must", status: "met", evidence: "in Python" },
            { requirement: "Kubernetes", priority: "must", status: "met", evidence: "Ran Kubernetes clusters" },
        ];
        expect(matchScore(claimed)).toBe(100);
        expect(matchScore(verifyRequirements(claimed, resume))).toBe(50);
    });
});

describe("matchScore and matchVerdict", () => {
    it("weights must-haves double and partial as half", () => {
        const reqs = [
            { priority: "must", status: "met" },     // 2 of 2
            { priority: "must", status: "partial" }, // 1 of 2
            { priority: "nice", status: "missing" }, // 0 of 1
        ];
        expect(matchScore(reqs)).toBe(60); // 3 / 5
        expect(matchVerdict(reqs)).toBe("Partial match. 1 of 2 must-have requirements met.");
    });

    it("is 0 with no requirements", () => {
        expect(matchScore([])).toBe(0);
    });
});

describe("keywordChips", () => {
    it("splits keywords into matched and missing using whole words", () => {
        const [chips] = keywordChips([{ keywords: ["Python", "Airflow", "Kafka"] }], resume);
        expect(chips.matched).toEqual(["Python", "Airflow"]);
        expect(chips.missing).toEqual(["Kafka"]);
    });

    it("does not match 'R' inside 'React'", () => {
        const [chips] = keywordChips([{ keywords: ["R", "React"] }], resume);
        expect(chips.matched).toEqual(["React"]);
        expect(chips.missing).toEqual(["R"]);
    });

    it("handles requirements without keywords", () => {
        expect(keywordChips([{}], resume)).toEqual([{ matched: [], missing: [] }]);
    });
});

describe("experienceSummary", () => {
    it("full-time only", () => {
        expect(experienceSummary({ experience: [{ title: "Engineer", duration: "Jan 2023 - Feb 2024" }] }, NOW))
            .toBe("1 year 2 months full-time");
    });

    it("internship only (title contains 'intern')", () => {
        expect(experienceSummary({ experience: [{ title: "Software Intern", duration: "Jun 2022 - Nov 2022" }] }, NOW))
            .toBe("6 months internship");
    });

    it("mixed internship and full-time, with Present", () => {
        const data = {
            experience: [
                { title: "ML Engineering Intern", duration: "Jun 2023 – Nov 2023" },
                { title: "ML Engineer", duration: "Jan 2024 - Present" },
            ],
        };
        expect(experienceSummary(data, NOW)).toBe("6 months internship + 1 year 1 month full-time");
    });

    it("does not treat 'International' as an internship", () => {
        expect(experienceSummary({ experience: [{ title: "International Sales Lead", duration: "Jan 2020 - Dec 2020" }] }, NOW))
            .toBe("1 year full-time");
    });

    it("counts overlapping roles once", () => {
        const data = {
            experience: [
                { title: "Engineer", duration: "Jan 2020 - Dec 2020" },
                { title: "Consultant", duration: "Jul 2020 - Jun 2021" },
            ],
        };
        expect(experienceSummary(data, NOW)).toBe("1 year 6 months full-time");
    });

    it("missing or unparseable dates", () => {
        expect(experienceSummary({ experience: [{ title: "Engineer" }] }, NOW)).toBe("Duration not stated in resume");
        expect(experienceSummary({ experience: [{ title: "Engineer", duration: "a while" }] }, NOW)).toBe("Duration not stated in resume");
        expect(experienceSummary({}, NOW)).toBe("Duration not stated in resume");
    });

    it("parses common date formats", () => {
        expect(parseDuration("01/2022 - 03/2022", NOW)).toEqual([2022 * 12, 2022 * 12 + 2]);
        expect(parseDuration("September 2021 to May 2022", NOW)).toEqual([2021 * 12 + 8, 2022 * 12 + 4]);
        expect(parseDuration("2019 - 2020", NOW)).toEqual([2019 * 12, 2020 * 12 + 11]);
        expect(parseDuration("Mar 2024 - Jan 2023", NOW)).toBeNull();
    });
});
