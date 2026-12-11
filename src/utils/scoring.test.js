import { describe, it, expect } from "vitest";
import {
    bulletPoints,
    bulletLabel,
    overallScore,
    dimensionStats,
    labelCounts,
} from "./scoring.js";

// All 7 checks pass (hasBuzzwords false = pass).
const perfect = {
    actionVerb: true, hasMetric: true, hasImpact: true, isSpecific: true,
    goodLength: true, starComplete: true, hasBuzzwords: false,
};
// All 7 checks fail.
const worst = {
    actionVerb: false, hasMetric: false, hasImpact: false, isSpecific: false,
    goodLength: false, starComplete: false, hasBuzzwords: true,
};

describe("bulletLabel thresholds", () => {
    it.each([0, 1, 2])("%i points is critical", n => expect(bulletLabel(n)).toBe("critical"));
    it.each([3, 4, 5])("%i points is weak", n => expect(bulletLabel(n)).toBe("weak"));
    it.each([6, 7])("%i points is strong", n => expect(bulletLabel(n)).toBe("strong"));
});

describe("bulletPoints", () => {
    it("scores 7 when every check passes", () => {
        expect(bulletPoints(perfect)).toBe(7);
    });

    it("scores 0 when every check fails", () => {
        expect(bulletPoints(worst)).toBe(0);
    });

    it("treats hasBuzzwords as a negative check", () => {
        expect(bulletPoints({ ...perfect, hasBuzzwords: true })).toBe(6);
        expect(bulletPoints({ ...worst, hasBuzzwords: false })).toBe(1);
    });

    it("never counts missing checks as passes", () => {
        expect(bulletPoints({})).toBe(0);
        expect(bulletPoints(undefined)).toBe(0);
        expect(bulletPoints(null)).toBe(0);
    });
});

describe("overallScore", () => {
    it("returns 0 for an empty list", () => {
        expect(overallScore([])).toBe(0);
    });

    it("is the share of checks passed on a known sample", () => {
        const bullets = [
            { dimensions: perfect },                                         // 7
            { dimensions: { ...perfect, hasMetric: false, hasBuzzwords: true } }, // 5
            { dimensions: worst },                                           // 0
        ];
        // 12 / 21 * 100 = 57.14 -> 57
        expect(overallScore(bullets)).toBe(57);
    });

    it("is 100 when every check passes and 0 when none do", () => {
        expect(overallScore([{ dimensions: perfect }, { dimensions: perfect }])).toBe(100);
        expect(overallScore([{ dimensions: worst }])).toBe(0);
    });
});

describe("dimensionStats", () => {
    it("counts passes per dimension, inverting hasBuzzwords", () => {
        const stats = dimensionStats([
            { dimensions: perfect },
            { dimensions: { ...worst, hasMetric: true } },
        ]);
        expect(stats).toEqual({
            actionVerb: 1, hasMetric: 2, hasImpact: 1, isSpecific: 1,
            goodLength: 1, starComplete: 1, hasBuzzwords: 1,
        });
    });

    it("returns all zeros for an empty list", () => {
        expect(Object.values(dimensionStats([])).every(v => v === 0)).toBe(true);
    });
});

describe("labelCounts", () => {
    it("counts computed labels, ignoring any AI-provided score", () => {
        const counts = labelCounts([
            { score: "critical", dimensions: perfect },
            { dimensions: { ...perfect, hasMetric: false, hasImpact: false, goodLength: false } }, // 4
            { score: "strong", dimensions: worst },
        ]);
        expect(counts).toEqual({ strong: 1, weak: 1, critical: 1 });
    });

    it("returns zeros for an empty list", () => {
        expect(labelCounts([])).toEqual({ strong: 0, weak: 0, critical: 0 });
    });
});
