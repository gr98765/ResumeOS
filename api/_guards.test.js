import { describe, it, expect } from "vitest";
import {
    isPost,
    bodyBytes,
    bodyTooLarge,
    isValidKind,
    validateMessages,
    cleanMessages,
    clampMaxTokens,
    clampTemperature,
    clientIp,
    createRateLimiter,
    MAX_BODY_BYTES,
    MAX_MESSAGES,
    MAX_CONTENT_CHARS,
} from "./_guards.js";

const msg = (role = "user", content = "hi") => ({ role, content });

describe("method", () => {
    it("allows only POST", () => {
        expect(isPost("POST")).toBe(true);
        expect(isPost("post")).toBe(true);
        expect(isPost("GET")).toBe(false);
        expect(isPost(undefined)).toBe(false);
    });
});

describe("body size", () => {
    it("allows exactly 30 KB and rejects one byte more", () => {
        expect(MAX_BODY_BYTES).toBe(30 * 1024);
        expect(bodyTooLarge(30 * 1024)).toBe(false);
        expect(bodyTooLarge(30 * 1024 + 1)).toBe(true);
    });

    it("measures the parsed body when there is no content-length header", () => {
        const body = { messages: [msg("user", "x".repeat(31 * 1024))] };
        expect(bodyTooLarge(bodyBytes(undefined, body))).toBe(true);
        expect(bodyTooLarge(bodyBytes(undefined, { messages: [msg()] }))).toBe(false);
    });

    it("trusts a larger content-length header", () => {
        expect(bodyTooLarge(bodyBytes("40000", { a: 1 }))).toBe(true);
    });

    it("counts multi-byte characters in bytes", () => {
        expect(bodyBytes(undefined, "é")).toBe(2);
    });
});

describe("validateMessages", () => {
    it("accepts a valid conversation", () => {
        expect(validateMessages([msg("system", "rules"), msg("user"), msg("assistant", "ok")])).toBeNull();
    });

    it("allows 24 messages and rejects 25", () => {
        expect(MAX_MESSAGES).toBe(24);
        expect(validateMessages(Array.from({ length: 24 }, () => msg()))).toBeNull();
        expect(validateMessages(Array.from({ length: 25 }, () => msg()))).toMatch(/At most 24/);
    });

    it("allows 8000 characters per message and rejects 8001", () => {
        expect(MAX_CONTENT_CHARS).toBe(8000);
        expect(validateMessages([msg("user", "x".repeat(8000))])).toBeNull();
        expect(validateMessages([msg("user", "x".repeat(8001))])).toMatch(/8000/);
    });

    it("only allows system, user and assistant roles", () => {
        expect(validateMessages([msg("tool")])).toMatch(/role/);
        expect(validateMessages([msg("developer")])).toMatch(/role/);
        expect(validateMessages([msg("function")])).toMatch(/role/);
    });

    it("rejects empty, non-array and malformed input", () => {
        expect(validateMessages([])).not.toBeNull();
        expect(validateMessages("hi")).not.toBeNull();
        expect(validateMessages([null])).not.toBeNull();
        expect(validateMessages([{ role: "user", content: 42 }])).not.toBeNull();
    });

    it("forwards only role and content", () => {
        expect(cleanMessages([{ role: "user", content: "hi", name: "x", model: "other" }]))
            .toEqual([{ role: "user", content: "hi" }]);
    });
});

describe("kind and limits", () => {
    it("only knows recruiter_chat and jd_match", () => {
        expect(isValidKind("recruiter_chat")).toBe(true);
        expect(isValidKind("jd_match")).toBe(true);
        expect(isValidKind("candidate_chat")).toBe(false);
        expect(isValidKind("toString")).toBe(false);
    });

    it("clamps max_tokens to 600 for recruiter_chat", () => {
        expect(clampMaxTokens("recruiter_chat")).toBe(600);
        expect(clampMaxTokens("recruiter_chat", 100000)).toBe(600);
        expect(clampMaxTokens("recruiter_chat", 200)).toBe(200);
    });

    it("clamps max_tokens to 2500 for jd_match", () => {
        expect(clampMaxTokens("jd_match")).toBe(2500);
        expect(clampMaxTokens("jd_match", 8192)).toBe(2500);
        expect(clampMaxTokens("jd_match", -5)).toBe(2500);
        expect(clampMaxTokens("jd_match", "abc")).toBe(2500);
    });

    it("keeps temperature between 0 and 1", () => {
        expect(clampTemperature(2)).toBe(1);
        expect(clampTemperature(-1)).toBe(0);
        expect(clampTemperature("x")).toBe(0.7);
        expect(clampTemperature(0.3)).toBe(0.3);
    });
});

describe("clientIp", () => {
    it("uses the first x-forwarded-for address", () => {
        expect(clientIp({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" })).toBe("1.2.3.4");
        expect(clientIp({ "x-real-ip": "5.6.7.8" })).toBe("5.6.7.8");
        expect(clientIp({}, "9.9.9.9")).toBe("9.9.9.9");
    });
});

describe("createRateLimiter", () => {
    it("allows 20 requests, blocks the 21st, and resets after the window", () => {
        let t = 1_000_000;
        const allow = createRateLimiter({ limit: 20, windowMs: 10 * 60 * 1000, now: () => t });

        for (let i = 0; i < 20; i++) expect(allow("1.1.1.1")).toBe(true);
        expect(allow("1.1.1.1")).toBe(false);

        t += 10 * 60 * 1000 - 1; // still inside the window
        expect(allow("1.1.1.1")).toBe(false);

        t += 1; // window has passed
        expect(allow("1.1.1.1")).toBe(true);
    });

    it("tracks each IP separately", () => {
        const allow = createRateLimiter({ limit: 1, windowMs: 1000, now: () => 0 });
        expect(allow("a")).toBe(true);
        expect(allow("a")).toBe(false);
        expect(allow("b")).toBe(true);
    });

    it("defaults to 20 per 10 minutes", () => {
        let t = 0;
        const allow = createRateLimiter({ now: () => t });
        for (let i = 0; i < 20; i++) allow("x");
        expect(allow("x")).toBe(false);
        t = 10 * 60 * 1000;
        expect(allow("x")).toBe(true);
    });
});
