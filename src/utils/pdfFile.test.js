import { describe, it, expect } from "vitest";
import {
    bytesToBase64,
    base64ToBytes,
    base64ToBlob,
    canStorePdf,
    MAX_STORED_PDF_BYTES,
} from "./pdfFile.js";

describe("base64 round trip", () => {
    it("returns the exact bytes, including all 256 byte values", () => {
        const bytes = new Uint8Array(256 * 3);
        for (let i = 0; i < bytes.length; i++) bytes[i] = i % 256;
        expect(Array.from(base64ToBytes(bytesToBase64(bytes)))).toEqual(Array.from(bytes));
    });

    it("handles a PDF header and inputs larger than one chunk", () => {
        const header = new TextEncoder().encode("%PDF-1.7\n");
        const big = new Uint8Array(100_000);
        big.set(header);
        for (let i = header.length; i < big.length; i++) big[i] = (i * 31) % 256;
        const back = base64ToBytes(bytesToBase64(big));
        expect(back.length).toBe(big.length);
        expect(new TextDecoder().decode(back.slice(0, header.length))).toBe("%PDF-1.7\n");
        expect(back[99_999]).toBe(big[99_999]);
    });

    it("builds a PDF Blob of the right size and type", async () => {
        const bytes = new TextEncoder().encode("%PDF-1.4 test");
        const blob = base64ToBlob(bytesToBase64(bytes));
        expect(blob.type).toBe("application/pdf");
        expect(blob.size).toBe(bytes.length);
        expect(new Uint8Array(await blob.arrayBuffer())).toEqual(bytes);
    });
});

describe("canStorePdf (600 KB limit)", () => {
    it("is 600 KB", () => {
        expect(MAX_STORED_PDF_BYTES).toBe(600 * 1024);
    });

    it("allows files up to and including 600 KB", () => {
        expect(canStorePdf(1)).toBe(true);
        expect(canStorePdf(600 * 1024)).toBe(true);
    });

    it("rejects files over 600 KB, and empty or invalid sizes", () => {
        expect(canStorePdf(600 * 1024 + 1)).toBe(false);
        expect(canStorePdf(0)).toBe(false);
        expect(canStorePdf(NaN)).toBe(false);
    });

    it("keeps the stored base64 under Firestore's 1 MiB document limit", () => {
        const base64Length = Math.ceil(MAX_STORED_PDF_BYTES / 3) * 4;
        expect(base64Length).toBeLessThan(1024 * 1024 - 100 * 1024); // leaves ~100 KB for the resume JSON
    });
});
