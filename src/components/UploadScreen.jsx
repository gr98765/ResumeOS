// UploadScreen.jsx 

import { useState, useRef } from "react";
import { validatePdfFile } from "../pdfParser.js";
import Brand from "./Brand.jsx";
import { color, font, radius, space, text, ui } from "../theme.js";

export default function UploadScreen({ onFileSelect, isLoading, loadingMsg, uploadError }) {
    // isDragging
    const [isDragging, setIsDragging] = useState(false);
    const [error, setError] = useState("");
    const fileInputRef = useRef(null);

    // ── Drag event handlers
    function handleDragOver(e) {
        e.preventDefault(); // 
        setIsDragging(true);
    }

    function handleDragLeave() {
        setIsDragging(false);
    }

    function handleDrop(e) {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files[0];
        validateAndSelect(file);
    }

    function handleFileInput(e) {
        const file = e.target.files[0];
        validateAndSelect(file);
    }

    function validateAndSelect(file) {
        setError("");
        if (!file) return;
        const problem = validatePdfFile(file);
        if (problem) {
            setError(problem);
            return;
        }
        onFileSelect(file);
    }

    const shownError = error || uploadError;

    return (
        <div style={ui.page}>
            <Brand />
            <main style={styles.main}>
                <div style={styles.intro}>
                    <h1 style={styles.headline}>
                        <span style={styles.headlineLine}>Chat with a resume.</span>
                        <span style={styles.headlineLine}>Score every bullet.</span>
                    </h1>
                    <p style={{ ...text.muted, fontSize: 17, maxWidth: 560 }}>
                        Upload a PDF to get a skill graph, bullet scoring, rewrites and a shareable recruiter link. Free, and it runs in your browser.
                    </p>
                </div>

                {isLoading ? (
                    <div style={styles.loadingBox} aria-busy="true">
                        <p style={text.body} role="status">{loadingMsg || "Working..."}</p>
                        <div style={ui.stack(space.sm)}>
                            <div style={ui.skeleton(12, "90%")} />
                            <div style={ui.skeleton(12, "70%")} />
                        </div>
                    </div>
                ) : (
                    <div
                        role="button"
                        tabIndex={0}
                        aria-label="Upload resume PDF"
                        style={{
                            ...styles.dropZone,
                            ...(isDragging ? styles.dropZoneActive : {}),
                        }}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        onClick={() => fileInputRef.current?.click()}
                        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && fileInputRef.current?.click()}
                    >
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".pdf"
                            style={{ display: "none" }}
                            onChange={handleFileInput}
                        />
                        <span style={styles.uploadIcon} aria-hidden="true">⊕</span>
                        <p style={text.h3}>
                            {isDragging ? "Release to upload" : "Drop your resume PDF here"}
                        </p>
                        <p style={text.small}>or <span style={styles.browse}>browse files</span> · text-based PDF, up to 5 MB</p>
                    </div>
                )}

                {shownError && !isLoading && (
                    <p style={{ ...ui.errorBox, marginTop: space.md }} role="alert">{shownError}</p>
                )}

                <ul style={styles.features}>
                    {["Skill graph", "Resume chat", "Bullet rewrites", "Mock interview", "Recruiter profile"].map((f) => (
                        <li key={f} style={ui.pill}>{f}</li>
                    ))}
                </ul>

                <p style={text.small}>
                    Your PDF is read in your browser with pdf.js. The extracted text is sent to Groq for analysis.
                </p>
            </main>
        </div>
    );
}

const styles = {
    main: {
        maxWidth: 760, margin: "0 auto",
        padding: `${space.xxl * 2}px ${space.lg}px ${space.xxl}px`,
        display: "flex", flexDirection: "column",
    },
    intro: { ...ui.stack(space.lg), marginBottom: space.xxl },
    // Normal-width sans heading; two fixed lines on desktop, at most 3 at 375px
    headline: {
        fontFamily: font.body, fontWeight: 600, color: color.ink, margin: 0,
        fontSize: "clamp(32px, 5vw, 56px)", lineHeight: 1.1, letterSpacing: "-0.025em",
        maxWidth: "12em",
    },
    headlineLine: { display: "block" },
    uploadIcon: { fontSize: 32, lineHeight: 1, color: color.accent, marginBottom: space.sm },
    dropZone: {
        ...ui.stack(space.xs),
        alignItems: "center", textAlign: "center",
        background: color.surface,
        border: `1px dashed ${color.borderStrong}`,
        borderRadius: radius.md,
        padding: `${space.xxl * 1.5}px ${space.xl}px`,
        cursor: "pointer",
        transition: "border-color 0.15s, background 0.15s",
    },
    dropZoneActive: { borderColor: color.accent, background: color.accentSoft },
    browse: { color: color.accent, fontWeight: 500, textDecoration: "underline" },
    loadingBox: { ...ui.card, ...ui.stack(space.md), padding: space.xxl },
    features: {
        listStyle: "none", padding: 0, margin: `${space.xxl}px 0 ${space.lg}px`,
        display: "flex", flexWrap: "wrap", gap: space.sm,
        fontFamily: font.body,
    },
};
