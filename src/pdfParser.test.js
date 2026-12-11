import { describe, it, expect } from "vitest";
import {
    validatePdfFile,
    validateExtractedText,
    MAX_PDF_BYTES,
    SCANNED_PDF_MESSAGE,
} from "./pdfParser.js";

const file = (overrides = {}) => ({ name: "resume.pdf", type: "application/pdf", size: 1000, ...overrides });

describe("validatePdfFile", () => {
    it("accepts a normal PDF", () => {
        expect(validatePdfFile(file())).toBeNull();
    });

    it("accepts a .pdf with an empty MIME type", () => {
        expect(validatePdfFile(file({ type: "" }))).toBeNull();
    });

    it("rejects non-PDF files", () => {
        expect(validatePdfFile(file({ name: "resume.docx", type: "application/msword" }))).toMatch(/PDF/);
        expect(validatePdfFile(file({ name: "photo.png", type: "image/png" }))).toMatch(/PDF/);
    });

    it("rejects files over 5 MB", () => {
        expect(validatePdfFile(file({ size: MAX_PDF_BYTES + 1 }))).toMatch(/5 MB/);
        expect(validatePdfFile(file({ size: MAX_PDF_BYTES }))).toBeNull();
    });

    it("rejects a missing file", () => {
        expect(validatePdfFile(null)).not.toBeNull();
    });
});

describe("validateExtractedText", () => {
    it("rejects text under 200 characters as a scanned PDF", () => {
        expect(validateExtractedText("a".repeat(199))).toBe(SCANNED_PDF_MESSAGE);
        expect(validateExtractedText("")).toBe(SCANNED_PDF_MESSAGE);
        expect(validateExtractedText("   \n\n  ")).toBe(SCANNED_PDF_MESSAGE);
    });

    it("accepts text of 200 characters or more", () => {
        expect(validateExtractedText("a".repeat(200))).toBeNull();
    });
});
