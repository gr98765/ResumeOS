import { describe, it, expect } from "vitest";
import { mentionsSkill, buildSkillGraph } from "./skillGraph.js";

describe("mentionsSkill", () => {
    it("matches case-insensitively", () => {
        expect(mentionsSkill("Built APIs in python", "Python")).toBe(true);
    });

    it("matches whole words only", () => {
        expect(mentionsSkill("Built a React app", "R")).toBe(false);
        expect(mentionsSkill("Used Java daily", "JavaScript")).toBe(false);
        expect(mentionsSkill("Wrote JavaScript", "Java")).toBe(false);
        expect(mentionsSkill("Analysis in R and SQL", "R")).toBe(true);
    });

    it("handles skills with symbols", () => {
        expect(mentionsSkill("Ported code to C++, then Go", "C++")).toBe(true);
        expect(mentionsSkill("Built services on Node.js.", "Node.js")).toBe(true);
    });
});

describe("buildSkillGraph", () => {
    const experience = [
        { title: "Engineer", company: "A", bullets: ["Built Python APIs on AWS", "Wrote SQL reports"] },
        { title: "Intern", company: "B", bullets: ["Automated Python scripts"] },
    ];
    const skills = ["Python", "AWS", "SQL", "Docker"];

    it("counts the bullets that mention each skill", () => {
        const { mentions } = buildSkillGraph(skills, experience);
        expect(mentions.Python).toEqual([0, 2]);
        expect(mentions.AWS).toEqual([0]);
        expect(mentions.SQL).toEqual([1]);
        expect(mentions.Docker).toEqual([]);
    });

    it("links skills only when they share a bullet", () => {
        const { links } = buildSkillGraph(skills, experience);
        expect(links).toEqual([{ source: "Python", target: "AWS", weight: 1 }]);
    });

    it("keeps the role for each bullet", () => {
        const { bullets } = buildSkillGraph(skills, experience);
        expect(bullets[2]).toEqual({ text: "Automated Python scripts", title: "Intern", company: "B" });
    });
});
