import { describe, it, expect } from "vitest";
import { extractJSON, JSONExtractError } from "./extractJSON.js";

describe("extractJSON", () => {
    it("parses valid JSON", () => {
        expect(extractJSON('{"a":1,"b":[2,3]}')).toEqual({ a: 1, b: [2, 3] });
    });

    it("parses JSON wrapped in prose and code fences", () => {
        const raw = 'Sure! Here is the result:\n```json\n{"name":"Ada","skills":["x"]}\n```\nHope that helps.';
        expect(extractJSON(raw)).toEqual({ name: "Ada", skills: ["x"] });
    });

    it("throws a clear error when there is no JSON", () => {
        expect(() => extractJSON("no json here")).toThrow(JSONExtractError);
        expect(() => extractJSON("no json here")).toThrow(/No JSON object found/);
    });

    it("throws on malformed JSON", () => {
        expect(() => extractJSON('{"a": 1,}')).toThrow(/invalid JSON/);
    });

    it("throws on empty or non-string input", () => {
        expect(() => extractJSON("")).toThrow(JSONExtractError);
        expect(() => extractJSON(undefined)).toThrow(JSONExtractError);
    });
});
