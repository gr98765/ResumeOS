// App.jsx — Main app with two separate interfaces:
//   /dashboard     → Candidate tools (private, full feature set)
//   /r/:shareId    → Recruiter view (public, clean read-only)

import { useState, useEffect } from "react";
import UploadScreen from "./components/UploadScreen.jsx";
import SkillGraph from "./components/SkillGraph.jsx";
import ChatPanel from "./components/ChatPanel.jsx";
import ResumeAnalyser from "./components/ResumeAnalyser.jsx";
import RecruiterView from "./components/RecruiterView.jsx";
import ApiKeyGate from "./components/ApiKeyGate.jsx";
import { extractTextFromPDF } from "./pdfParser.js";
import { parseResume } from "./groq.js";
import { saveResume, loadResume, isCurrentUserOwner, setAllowDownload as saveAllowDownload } from "./firebase.js";
import { canStorePdf, fileToBase64, PDF_TOO_LARGE_MESSAGE } from "./utils/pdfFile.js";
import Brand from "./components/Brand.jsx";
import { color, font, layout, space, text, ui } from "./theme.js";
import { useIsNarrow } from "./useMediaQuery.js";

// Recruiter links (/r/:shareId) are detected before the first render,
// so a visitor never sees the API key screen.
const SHARE_PATH = /^\/r\/([a-zA-Z0-9]{6})$/;
const initialShareId = () => window.location.pathname.match(SHARE_PATH)?.[1] || null;

// Storage can be blocked (private mode, strict settings); never let that break the page
function readStoredKey() {
  try {
    return sessionStorage.getItem("groq_api_key") || "";
  } catch {
    return "";
  }
}

export default function App() {
  const [apiKey, setApiKey] = useState(() => (initialShareId() ? "" : readStoredKey()));
  const [resumeData, setResumeData] = useState(null);
  const [shareId, setShareId] = useState(null);
  const [isOwner, setIsOwner] = useState(false);
  const [isLoading, setIsLoading] = useState(() => Boolean(initialShareId()));
  const [loadingMsg, setLoadingMsg] = useState("");
  const [activeTab, setActiveTab] = useState("graph");
  const [copied, setCopied] = useState(false);
  const [initError, setInitError] = useState(null);
  const [uploadError, setUploadError] = useState("");
  const [view, setView] = useState(() => (initialShareId() ? "recruiter" : "candidate"));
  const [sharedPdf, setSharedPdf] = useState(null);          // recruiter view: { pdfBase64, pdfName, allowDownload }
  const [pdfStored, setPdfStored] = useState(false);         // candidate: original PDF saved with the resume
  const [pdfNotice, setPdfNotice] = useState("");            // candidate: why the PDF was not stored
  const [allowDownload, setAllowDownload] = useState(true);
  const [allowSaving, setAllowSaving] = useState(false);
  const [allowError, setAllowError] = useState("");
  const isNarrow = useIsNarrow();


  useEffect(() => {
    const id = initialShareId();
    if (id) {
      setView("recruiter");
      loadSharedResume(id);
    }
  }, []);

  async function loadSharedResume(id) {
    setIsLoading(true);
    setLoadingMsg("Loading resume...");
    try {
      const data = await loadResume(id);
      if (!data) { setInitError("Resume not found. This link may have expired."); return; }
      setResumeData(data.resumeData);
      setSharedPdf(data.pdf);
      setShareId(id);
      const ownerCheck = await isCurrentUserOwner(id);
      setIsOwner(ownerCheck);
    } catch (err) {
      setInitError(`Failed to load: ${err.message}`);
    } finally {
      setIsLoading(false);
      setLoadingMsg("");
    }
  }

  async function handleFileSelect(file) {
    setUploadError("");
    setIsLoading(true);
    try {
      setLoadingMsg("Reading your PDF...");
      const rawText = await extractTextFromPDF(file);
      setLoadingMsg("Analysing with AI...");
      const parsed = await parseResume(rawText);
      setLoadingMsg("Saving to cloud...");
      // Keep the original PDF with the resume when it is small enough for one Firestore document
      let pdf = null;
      if (canStorePdf(file.size)) {
        pdf = { pdfBase64: await fileToBase64(file), pdfName: file.name || "resume.pdf", allowDownload: true };
      }
      const id = await saveResume(parsed, pdf);
      setPdfStored(Boolean(pdf));
      setPdfNotice(pdf ? "" : PDF_TOO_LARGE_MESSAGE);
      setAllowDownload(true);
      setAllowError("");
      setResumeData(parsed);
      setShareId(id);
      setIsOwner(true);
      window.history.pushState({}, "", `/dashboard`);
    } catch (err) {
      setUploadError(err.message);
    } finally {
      setIsLoading(false);
      setLoadingMsg("");
    }
  }

  async function copyLink() {
    const url = `${window.location.origin}/r/${shareId}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  async function handleAllowDownload(next) {
    setAllowDownload(next);
    setAllowError("");
    setAllowSaving(true);
    try {
      await saveAllowDownload(shareId, next);
    } catch (err) {
      setAllowDownload(!next); // put the checkbox back if the save failed
      setAllowError(`Could not update this setting: ${err.message}`);
    } finally {
      setAllowSaving(false);
    }
  }

  function handleReset() {
    setResumeData(null);
    setShareId(null);
    setIsOwner(false);
    window.history.pushState({}, "", "/");
  }

  if (isLoading && !resumeData) return (
    <div style={ui.page}>
      <Brand />
      <main style={styles.centered} aria-busy="true">
        <p style={text.muted} role="status">{loadingMsg || "Loading..."}</p>
        <div style={{ ...ui.stack(space.sm), width: "100%", maxWidth: 360 }}>
          <div style={ui.skeleton(12, "80%")} />
          <div style={ui.skeleton(12, "100%")} />
          <div style={ui.skeleton(12, "60%")} />
        </div>
      </main>
    </div>
  );

  if (initError) return (
    <div style={ui.page}>
      <Brand />
      <main style={styles.centered}>
        <h1 style={text.h2}>Something went wrong</h1>
        <p style={text.muted}>{initError}</p>
        <button style={ui.buttonSecondary} onClick={() => { setInitError(null); setView("candidate"); setApiKey(readStoredKey()); window.history.pushState({}, "", "/"); }}>
          Go to home page
        </button>
      </main>
    </div>
  );

  //  Recruiter view
  if (view === "recruiter" && resumeData) {
    return <RecruiterView resumeData={resumeData} shareId={shareId} pdf={sharedPdf} />;
  }

  // Recruiter links never fall through to the candidate screens
  if (view === "recruiter") return (
    <div style={ui.page}>
      <Brand />
      <main style={styles.centered}>
        <p style={text.muted} role="status">Loading resume...</p>
      </main>
    </div>
  );

  //  API Key Gate (candidate side only)
  if (!apiKey) return <ApiKeyGate onKeySubmit={(k) => setApiKey(k)} />;

  //  Upload screen
  if (!resumeData) return (
    <UploadScreen
      onFileSelect={handleFileSelect}
      isLoading={isLoading}
      loadingMsg={loadingMsg}
      uploadError={uploadError}
    />
  );

  const shareUrl = `${window.location.origin}/r/${shareId}`;
  const experience = resumeData.experience || [];
  const skills = resumeData.skills || [];

  //  Candidate Dashboard
  return (
    <div style={ui.page}>
      <Brand
        tag="My dashboard"
        right={<button style={ui.buttonSecondary} onClick={handleReset}>Upload new resume</button>}
      />

      <main style={ui.container}>
        {/* Page heading */}
        <div style={styles.pageHead}>
          <h1 style={text.h1}>{resumeData.name}</h1>
          {resumeData.summary
            ? <p style={{ ...text.muted, maxWidth: 720 }}>{resumeData.summary}</p>
            : <p style={text.small}>No summary was found in this resume.</p>}
        </div>

        {/* Share link */}
        {shareId && (
          <section style={styles.shareCard} aria-label="Recruiter link">
            <div style={{ ...ui.stack(space.xs), minWidth: 0, flex: 1 }}>
              <span style={text.label}>Recruiter link</span>
              <a href={shareUrl} style={styles.shareUrl}>{shareUrl}</a>
              <span style={text.small}>Recruiters see a clean profile and can ask questions about your resume.</span>
              <span style={styles.shareWarning}>Anyone with this link can view your resume.</span>
              {pdfStored && isOwner && (
                <>
                  <label style={styles.checkRow}>
                    <input
                      type="checkbox"
                      checked={allowDownload}
                      disabled={allowSaving}
                      onChange={(e) => handleAllowDownload(e.target.checked)}
                      style={styles.checkbox}
                    />
                    <span style={text.body}>Let recruiters view and download my original PDF</span>
                  </label>
                  <span style={styles.shareWarning}>Your PDF includes your contact details. Anyone with this link can view it if enabled.</span>
                  {allowError && <span style={{ ...ui.errorBox, padding: `${space.sm}px ${space.md}px` }} role="alert">{allowError}</span>}
                </>
              )}
              {pdfNotice && <span style={text.small}>{pdfNotice}</span>}
            </div>
            <button style={ui.buttonPrimary} onClick={copyLink}>
              {copied ? "Copied" : "Copy link"}
            </button>
          </section>
        )}

        <div style={{ ...styles.columns, gridTemplateColumns: isNarrow ? "minmax(0, 1fr)" : `minmax(0, 1fr) ${layout.sidebar}px` }}>
          {/* LEFT */}
          <div style={ui.stack(space.xl)}>
            <ResumeAnalyser resumeData={resumeData} />

            <section style={ui.stack(space.md)}>
              <div style={styles.tabRow} role="tablist" aria-label="Resume details">
                {[
                  { id: "graph", label: "Skill graph" },
                  { id: "experience", label: "Experience" },
                  { id: "skills", label: "Skills & education" },
                ].map(t => (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={activeTab === t.id}
                    style={{ ...styles.tabBtn, ...(activeTab === t.id ? styles.tabBtnActive : {}) }}
                    onClick={() => setActiveTab(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {activeTab === "graph" && (
                <SkillGraph skills={skills} experience={experience} />
              )}

              {activeTab === "experience" && (
                <div style={ui.card}>
                  {experience.length === 0 && <p style={text.muted}>No experience entries were found in this resume.</p>}
                  {experience.map((exp, i) => (
                    <div key={i}>
                      <div style={styles.expHeader}>
                        <div style={{ minWidth: 0 }}>
                          <h3 style={text.h3}>{exp.title}</h3>
                          <div style={text.muted}>{exp.company}</div>
                        </div>
                        {exp.duration && <div style={styles.expDuration}>{exp.duration}</div>}
                      </div>
                      <ul style={styles.bullets}>
                        {(exp.bullets || []).map((b, j) => (
                          <li key={j} style={styles.bullet}>{b}</li>
                        ))}
                      </ul>
                      {i < experience.length - 1 && <hr style={ui.divider} />}
                    </div>
                  ))}
                </div>
              )}

              {activeTab === "skills" && (
                <div style={ui.card}>
                  <h2 style={{ ...text.h2, marginBottom: space.md }}>Skills</h2>
                  {skills.length === 0
                    ? <p style={text.muted}>No skills were found in this resume.</p>
                    : (
                      <div style={styles.skillsGrid}>
                        {skills.map((s, i) => <span key={i} style={ui.pill}>{s}</span>)}
                      </div>
                    )}
                  {resumeData.education?.length > 0 && (
                    <>
                      <hr style={ui.divider} />
                      <h2 style={{ ...text.h2, marginBottom: space.md }}>Education</h2>
                      <div style={ui.stack(space.md)}>
                        {resumeData.education.map((edu, i) => (
                          <div key={i}>
                            <h3 style={text.h3}>{edu.degree}</h3>
                            <div style={text.muted}>{edu.institution}{edu.year && ` · ${edu.year}`}</div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* RIGHT — Candidate chat */}
          <aside style={isNarrow ? null : styles.sticky}>
            <ChatPanel resumeData={resumeData} />
          </aside>
        </div>
      </main>
    </div>
  );
}

const styles = {
  centered: {
    minHeight: "70vh", display: "flex", flexDirection: "column", alignItems: "center",
    justifyContent: "center", gap: space.lg, padding: space.lg, textAlign: "center",
  },
  pageHead: { ...ui.stack(space.sm), marginBottom: space.xl },
  shareCard: {
    ...ui.card, display: "flex", alignItems: "center", gap: space.lg, flexWrap: "wrap",
    marginBottom: space.xl, padding: `${space.lg}px ${space.xl}px`,
  },
  shareUrl: { fontFamily: font.mono, fontSize: 14, color: color.accent, wordBreak: "break-all", textDecoration: "none" },
  checkRow: { display: "flex", alignItems: "flex-start", gap: space.sm, marginTop: space.sm, cursor: "pointer" },
  checkbox: { width: 18, height: 18, marginTop: 3, accentColor: color.accent, flexShrink: 0 },
  shareWarning: { fontSize: 13, lineHeight: 1.5, color: color.weak, fontWeight: 500 },
  columns: { display: "grid", gap: space.xl, alignItems: "start" },
  // Stretch to the row height so the chat panel inside can stick while the page scrolls
  sticky: { alignSelf: "stretch" },
  tabRow: { display: "flex", gap: space.xl, borderBottom: `1px solid ${color.border}`, overflowX: "auto" },
  tabBtn: {
    background: "none", border: "none", borderBottom: "2px solid transparent",
    padding: `${space.sm}px 0`, marginBottom: -1, color: color.inkMuted,
    fontFamily: font.body, fontSize: 15, fontWeight: 500, cursor: "pointer", whiteSpace: "nowrap",
  },
  tabBtnActive: { color: color.ink, borderBottomColor: color.accent },
  expHeader: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: space.md, flexWrap: "wrap", marginBottom: space.sm },
  expDuration: { ...text.number, fontSize: 13, color: color.inkSubtle, whiteSpace: "nowrap" },
  bullets: { margin: 0, paddingLeft: 20 },
  bullet: { ...text.body, marginBottom: space.xs },
  skillsGrid: { display: "flex", flexWrap: "wrap", gap: space.sm },
};
