import { describe, it, expect } from "vitest";
import { friendlyErrorMessage, RATE_LIMIT_MESSAGE } from "./errors.js";

describe("friendlyErrorMessage", () => {
    it("maps HTTP 429 to the free-tier message", () => {
        expect(friendlyErrorMessage(429, "Too Many Requests")).toBe(RATE_LIMIT_MESSAGE);
    });

    it("maps 'rate limit' text in any case to the free-tier message", () => {
        expect(friendlyErrorMessage(400, "Rate limit reached for model")).toBe(RATE_LIMIT_MESSAGE);
        expect(friendlyErrorMessage(500, "rate_limit_exceeded")).toBe(RATE_LIMIT_MESSAGE);
    });

    it("passes other errors through", () => {
        expect(friendlyErrorMessage(401, "Invalid API Key")).toBe("Invalid API Key");
    });

    it("falls back to the status when there is no message", () => {
        expect(friendlyErrorMessage(500, "")).toMatch(/500/);
    });

    it("uses the exact wording", () => {
        expect(RATE_LIMIT_MESSAGE).toBe("Free-tier limit reached. Wait about 60 seconds and try again.");
    });
});
