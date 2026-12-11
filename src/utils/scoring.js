// scoring.js: pure functions for bullet and resume quality scoring.
// The AI only returns the 7 boolean checks; every label and score is computed here.

export const DIMENSIONS = [
    "actionVerb",
    "hasMetric",
    "hasImpact",
    "isSpecific",
    "goodLength",
    "starComplete",
    "hasBuzzwords",
];

// hasBuzzwords is a negative check: it passes when false.
const NEGATIVE = new Set(["hasBuzzwords"]);

export const THRESHOLDS = {
    strong: { min: 6, max: 7 },
    weak: { min: 3, max: 5 },
    critical: { min: 0, max: 2 },
};

// A check passes only on an explicit boolean, so a missing value never counts as a pass.
export function dimensionPasses(key, value) {
    return NEGATIVE.has(key) ? value === false : value === true;
}

// Checks passed out of 7.
export function bulletPoints(dimensions = {}) {
    const dims = dimensions || {};
    return DIMENSIONS.filter(key => dimensionPasses(key, dims[key])).length;
}

// 6-7 strong, 3-5 weak, 0-2 critical.
export function bulletLabel(points) {
    if (points >= THRESHOLDS.strong.min) return "strong";
    if (points >= THRESHOLDS.weak.min) return "weak";
    return "critical";
}

// Share of all checks passed across all bullets, 0-100.
export function overallScore(bullets = []) {
    if (bullets.length === 0) return 0;
    const total = bullets.reduce((sum, b) => sum + bulletPoints(b.dimensions), 0);
    return Math.round((total / (DIMENSIONS.length * bullets.length)) * 100);
}

// Pass count per dimension, e.g. { hasMetric: 4, ... }.
export function dimensionStats(bullets = []) {
    const stats = Object.fromEntries(DIMENSIONS.map(key => [key, 0]));
    for (const b of bullets) {
        for (const key of DIMENSIONS) {
            if (dimensionPasses(key, b.dimensions?.[key])) stats[key] += 1;
        }
    }
    return stats;
}

// Number of bullets per computed label.
export function labelCounts(bullets = []) {
    const counts = { strong: 0, weak: 0, critical: 0 };
    for (const b of bullets) counts[bulletLabel(bulletPoints(b.dimensions))] += 1;
    return counts;
}

export function qualityLabel(score) {
    if (score >= 70) return "good";
    if (score >= 45) return "moderate";
    return "needs significant improvement";
}
