import { describe, it, expect } from "vitest";
import { trimHistory, capInput, MAX_HISTORY_MESSAGES, MAX_INPUT_CHARS } from "./chat.js";

const makeHistory = n =>
    Array.from({ length: n }, (_, i) => ({ role: i % 2 ? "model" : "user", parts: [{ text: `m${i}` }] }));

describe("trimHistory", () => {
    it("keeps only the last 10 messages, in order", () => {
        const trimmed = trimHistory(makeHistory(25));
        expect(MAX_HISTORY_MESSAGES).toBe(10);
        expect(trimmed).toHaveLength(10);
        expect(trimmed[0].parts[0].text).toBe("m15");
        expect(trimmed[9].parts[0].text).toBe("m24");
    });

    it("leaves shorter histories untouched", () => {
        expect(trimHistory(makeHistory(4))).toHaveLength(4);
        expect(trimHistory([])).toEqual([]);
    });

    it("does not mutate the input", () => {
        const history = makeHistory(12);
        trimHistory(history);
        expect(history).toHaveLength(12);
    });
});

describe("capInput", () => {
    it("caps input at 1000 characters", () => {
        expect(MAX_INPUT_CHARS).toBe(1000);
        expect(capInput("a".repeat(1500))).toHaveLength(1000);
    });

    it("leaves input at or under the limit unchanged", () => {
        expect(capInput("a".repeat(1000))).toHaveLength(1000);
        expect(capInput("hello")).toBe("hello");
    });

    it("handles empty or missing input", () => {
        expect(capInput("")).toBe("");
        expect(capInput(undefined)).toBe("");
        expect(capInput(null)).toBe("");
    });
});
