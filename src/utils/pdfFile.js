// pdfFile.js: helpers for storing the original PDF in Firestore as base64 and turning it back into a file.

// Largest PDF we store. Base64 adds about a third, which keeps the Firestore document under its 1 MiB limit.
export const MAX_STORED_PDF_BYTES = 600 * 1024;

export const PDF_TOO_LARGE_MESSAGE =
    "Your PDF is over 600 KB, so recruiters will see the parsed view only.";

export function canStorePdf(sizeInBytes) {
    return Number.isFinite(sizeInBytes) && sizeInBytes > 0 && sizeInBytes <= MAX_STORED_PDF_BYTES;
}

// Uint8Array / ArrayBuffer -> base64 (chunked so large files don't overflow the call stack)
export function bytesToBase64(bytes) {
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    let binary = "";
    const CHUNK = 0x8000;
    for (let i = 0; i < arr.length; i += CHUNK) {
        binary += String.fromCharCode.apply(null, arr.subarray(i, i + CHUNK));
    }
    return btoa(binary);
}

export function base64ToBytes(base64) {
    const binary = atob(String(base64 || ""));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
}

export function base64ToBlob(base64, type = "application/pdf") {
    return new Blob([base64ToBytes(base64)], { type });
}

export async function fileToBase64(file) {
    return bytesToBase64(new Uint8Array(await file.arrayBuffer()));
}

// Open the PDF in a new tab. The Blob URL is released after a minute.
export function openPdf(base64) {
    const url = URL.createObjectURL(base64ToBlob(base64));
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function downloadPdf(base64, fileName = "resume.pdf") {
    const url = URL.createObjectURL(base64ToBlob(base64));
    const a = document.createElement("a");
    a.href = url;
    a.download = /\.pdf$/i.test(fileName) ? fileName : `${fileName}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
