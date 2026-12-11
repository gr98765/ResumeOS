// pdfParser.js — Extracts plain text from a PDF File object
// Uses pdf.js loaded from CDN

const PDFJS_VERSION = "3.11.174";
const PDFJS_CDN = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}`;

export const MAX_PDF_BYTES = 5 * 1024 * 1024;
export const MIN_TEXT_CHARS = 200;
export const SCANNED_PDF_MESSAGE =
    "This looks like a scanned PDF. Please upload a text-based PDF.";

// Returns an error message, or null if the file is acceptable.
export function validatePdfFile(file) {
    if (!file) return "Please choose a file.";
    const name = (file.name || "").toLowerCase();
    const isPdf =
        file.type === "application/pdf" ||
        (!file.type && name.endsWith(".pdf"));
    if (!isPdf) return "Please upload a PDF file only.";
    if (file.size > MAX_PDF_BYTES) return "File too large. Please use a PDF under 5 MB.";
    return null;
}

// Returns an error message, or null if enough text was extracted.
export function validateExtractedText(text) {
    if ((text || "").trim().length < MIN_TEXT_CHARS) return SCANNED_PDF_MESSAGE;
    return null;
}

// Load pdf.js script dynamically (only once)
function loadPdfJs() {
    return new Promise((resolve, reject) => {

        if (window.pdfjsLib) return resolve(window.pdfjsLib);

        const script = document.createElement("script");
        script.src = `${PDFJS_CDN}/pdf.min.js`;
        script.onload = () => {
            window.pdfjsLib.GlobalWorkerOptions.workerSrc = `${PDFJS_CDN}/pdf.worker.min.js`;
            resolve(window.pdfjsLib);
        };
        script.onerror = () => reject(new Error("Failed to load pdf.js"));
        document.head.appendChild(script);
    });
}

// ─── MAIN EXPORT: extractTextFromPDF 
export async function extractTextFromPDF(file) {
    const fileError = validatePdfFile(file);
    if (fileError) throw new Error(fileError);

    // Step 1: Load pdf.js library
    const pdfjsLib = await loadPdfJs();

    // Step 2: Read the file as an ArrayBuffer (raw binary data)
    // FileReader is the browser API for reading files
    const arrayBuffer = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = reject;
        reader.readAsArrayBuffer(file);
    });

    // Step 3: Load the PDF document from the binary data
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

    // Step 4: Loop through every page and extract text
    let fullText = "";
    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);

        // getTextContent returns an object with "items" array
        // Each item has a "str" property with the text
        const textContent = await page.getTextContent();

        // Join all text items on this page
        const pageText = textContent.items
            .map((item) => item.str)
            .join(" ")
            .replace(/\s+/g, " ")
            .trim();

        fullText += pageText + "\n\n";
    }

    const textError = validateExtractedText(fullText);
    if (textError) throw new Error(textError);

    return fullText.trim();
}