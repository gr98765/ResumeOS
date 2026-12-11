import { describe, it, expect } from "vitest";
import { generateShareId } from "./shareId.js";

describe("generateShareId", () => {
    it("returns 6 URL-safe characters", () => {
        for (let i = 0; i < 100; i++) {
            const id = generateShareId();
            expect(id).toHaveLength(6);
            expect(id).toMatch(/^[a-zA-Z0-9]{6}$/);
            expect(id).not.toMatch(/[0O1lI]/);
        }
    });
});
