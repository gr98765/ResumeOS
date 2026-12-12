// RecruiterView.jsx — Clean read-only interface for recruiters
// Accessed via /r/:shareId — no editing tools, no scoring, no interview
// AI chat is honest but professionally framed (recruiter-mode prompt)

import { useState, useRef, useEffect } from "react";
import { recruiterChat } from "../groq.js";
import { capInput, MAX_INPUT_CHARS } from "../utils/chat.js";
import SkillGraph from "./SkillGraph.jsx";
import JDMatcher from "./JDMatcher.jsx";
import SuggestionChips from "./SuggestionChips.jsx";
import Brand from "./Brand.jsx";
import { color, font, layout, space, text, ui, disabled, chat as chatStyles } from "../theme.js";
import { useIsNarrow } from "../useMediaQuery.js";
import { openPdf, downloadPdf } from "../utils/pdfFile.js";

const TRUST_NOTE = "AI-generated from the candidate's resume. Check details in the original resume.";

export default function RecruiterView({ resumeData, shareId, pdf = null }) {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: `Hi! I'm an AI assistant for ${resumeData.name}'s resume. Ask me anything — their skills, experience, projects, or how they'd fit a specific role.`,
    },
  ]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const bottomRef = useRef(null);
  const isNarrow = useIsNarrow();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function runChat(history) {
    setIsTyping(true);
    try {
      const apiHistory = history
        .filter(m => !m.isError)
        .map(m => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.text }],
        }));
      const response = await recruiterChat(resumeData, apiHistory);
      setMessages(prev => [...prev, { role: "assistant", text: response }]);
    } catch (err) {
      setMessages(prev => [...prev, {
        role: "assistant",
        text: err.message,
        isError: true,
      }]);
    } finally {
      setIsTyping(false);
    }
  }

  function sendMessage() {
    const trimmed = capInput(input).trim();
    if (!trimmed || isTyping) return;

    const newMessages = [...messages, { role: "user", text: trimmed }];
    setMessages(newMessages);
    setInput("");
    runChat(newMessages);
  }

  // Drop the failed reply and send the same conversation again
  function retryLast() {
    if (isTyping) return;
    const history = messages.filter(m => !m.isError);
    setMessages(history);
    runChat(history);
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  const hasUserMessage = messages.some(m => m.role === "user");

  const quickQuestions = [
    `What are ${resumeData.name.split(" ")[0]}'s strongest skills?`,
    "How many years of experience do they have?",
    "What's their most impressive project?",
    "Would they suit a senior role?",
    "What makes them stand out?",
  ];

  const totalYears = (() => {
    const exp = resumeData.experience || [];
    return exp.length > 0 ? `${exp.length} roles` : "—";
  })();

  const firstName = resumeData.name?.split(" ")[0] || "the candidate";
  const experience = resumeData.experience || [];
  const skills = resumeData.skills || [];
  const latest = experience[0];
  const headline = latest ? [latest.title, latest.company].filter(Boolean).join(" · ") : "";
  const contact = [resumeData.location, resumeData.email, resumeData.phone].filter(Boolean);
  const showGraph = activeTab === "graph";
  // Only offer the original when the candidate stored it and allowed it
  const canShowPdf = Boolean(pdf?.pdfBase64) && pdf?.allowDownload === true;

  return (
    <div style={ui.page}>
      <Brand tag="Recruiter view" />

      <main style={ui.container}>
        <div style={{ ...styles.columns, gridTemplateColumns: isNarrow ? "minmax(0, 1fr)" : `minmax(0, 1fr) ${layout.sidebar}px` }}>

          {/* LEFT — Profile */}
          <article style={ui.stack(space.xxl)}>

            {/* Header */}
            <header style={ui.stack(space.sm)}>
              <h1 style={text.h1}>{resumeData.name}</h1>
              {headline && <p style={{ ...text.body, fontSize: 17, color: color.inkMuted }}>{headline}</p>}
              {contact.length > 0 && (
                <p style={styles.contact}>
                  {contact.map((c, i) => (
                    <span key={i}>{i > 0 && <span style={styles.sep} aria-hidden="true">·</span>}{c}</span>
                  ))}
                </p>
              )}
              {canShowPdf && (
                <div style={styles.pdfActions}>
                  <button style={ui.buttonSecondary} onClick={() => openPdf(pdf.pdfBase64)}>View original PDF</button>
                  <button style={ui.buttonSecondary} onClick={() => downloadPdf(pdf.pdfBase64, pdf.pdfName)}>Download PDF</button>
                </div>
              )}
            </header>

            {/* Summary */}
            <section style={styles.section}>
              <h2 style={text.h2}>Summary</h2>
              {resumeData.summary
                ? <p style={{ ...text.body, maxWidth: 680 }}>{resumeData.summary}</p>
                : <p style={text.muted}>No summary in this resume.</p>}
            </section>

            {/* Skills */}
            <section style={styles.section}>
              <div style={styles.sectionHead}>
                <h2 style={text.h2}>Skills</h2>
                {skills.length > 0 && (
                  <button style={ui.buttonText} onClick={() => setActiveTab(showGraph ? "overview" : "graph")} aria-expanded={showGraph}>
                    {showGraph ? "Hide skill graph" : "Show skill graph"}
                  </button>
                )}
              </div>
              {skills.length === 0
                ? <p style={text.muted}>No skills listed.</p>
                : (
                  <div style={styles.pills}>
                    {skills.map((s, i) => <span key={i} style={ui.pill}>{s}</span>)}
                  </div>
                )}
              {showGraph && <SkillGraph skills={skills} experience={experience} />}
            </section>

            {/* Experience timeline */}
            <section style={styles.section}>
              <h2 style={text.h2}>Experience</h2>
              {experience.length === 0
                ? <p style={text.muted}>No experience entries in this resume.</p>
                : (
                  <ol style={styles.timeline}>
                    {experience.map((exp, i) => (
                      <li key={i} style={styles.timelineItem}>
                        <span style={styles.timelineDot} aria-hidden="true" />
                        <div style={styles.expHeader}>
                          <div style={{ minWidth: 0 }}>
                            <h3 style={text.h3}>{exp.title}</h3>
                            <div style={text.muted}>{exp.company}</div>
                          </div>
                          {exp.duration && <span style={styles.duration}>{exp.duration}</span>}
                        </div>
                        {(exp.bullets || []).length > 0 && (
                          <ul style={styles.bullets}>
                            {exp.bullets.map((b, j) => <li key={j} style={text.body}>{b}</li>)}
                          </ul>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
            </section>

            {/* Projects */}
            {resumeData.projects?.length > 0 && (
              <section style={styles.section}>
                <h2 style={text.h2}>Projects</h2>
                <div style={ui.stack(space.lg)}>
                  {resumeData.projects.map((p, i) => (
                    <div key={i} style={ui.stack(space.xs)}>
                      <h3 style={text.h3}>{p.name}</h3>
                      {p.description && <p style={text.body}>{p.description}</p>}
                      {(p.tech || []).length > 0 && (
                        <p style={styles.tech}>{p.tech.join(" · ")}</p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Education */}
            {resumeData.education?.length > 0 && (
              <section style={styles.section}>
                <h2 style={text.h2}>Education</h2>
                <div style={ui.stack(space.md)}>
                  {resumeData.education.map((edu, i) => (
                    <div key={i}>
                      <h3 style={text.h3}>{edu.degree}</h3>
                      <div style={text.muted}>{edu.institution}{edu.year && ` · ${edu.year}`}</div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </article>

          {/* RIGHT — Chat and JD match */}
          <aside style={ui.stack(space.xl)}>
            <section style={chatStyles.wrapper} aria-label={`Ask about ${firstName}`}>
              <div style={{ ...chatStyles.header, flexShrink: 0 }}>
                <h2 style={text.h2}>Ask about {firstName}</h2>
                <p style={text.small}>Answers come only from the resume. If it isn't there, the assistant says so.</p>
              </div>

              {/* Messages take the remaining height; header, suggestions and input keep their size */}
              <div style={{ ...chatStyles.messages, minHeight: 0 }} aria-live="polite">
                {messages.map((msg, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start" }}>
                    <div
                      style={{
                        ...chatStyles.bubble,
                        ...(msg.role === "user" ? chatStyles.bubbleUser : chatStyles.bubbleAssistant),
                        ...(msg.isError ? chatStyles.bubbleError : {}),
                      }}
                      role={msg.isError ? "alert" : undefined}
                    >
                      {msg.text.split("\n").map((line, j) => (
                        <span key={j}>{line}{j < msg.text.split("\n").length - 1 && <br />}</span>
                      ))}
                      {msg.isError && i === messages.length - 1 && (
                        <div style={{ marginTop: space.sm }}>
                          <button style={{ ...ui.buttonSecondary, ...disabled(isTyping) }} onClick={retryLast} disabled={isTyping}>
                            Retry
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {isTyping && (
                  <div style={{ display: "flex" }} role="status">
                    <div style={{ ...chatStyles.bubble, ...chatStyles.bubbleAssistant, color: color.inkSubtle }}>Thinking…</div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Suggestions: shared with the candidate chat */}
              <SuggestionChips
                suggestions={quickQuestions}
                hasMessages={hasUserMessage}
                onPick={(q) => setInput(capInput(q))}
              />

              <div style={{ ...chatStyles.inputArea, flexShrink: 0 }}>
                <textarea
                  aria-label="Question"
                  style={chatStyles.textarea}
                  value={input}
                  onChange={e => setInput(capInput(e.target.value))}
                  maxLength={MAX_INPUT_CHARS}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask anything about this candidate…"
                  rows={2}
                  disabled={isTyping}
                />
                <div style={chatStyles.inputFooter}>
                  <span style={chatStyles.charCount}>{input.length}/{MAX_INPUT_CHARS}</span>
                  <button
                    style={{ ...ui.buttonPrimary, padding: `${space.sm}px ${space.lg}px`, fontSize: 14, ...disabled(isTyping || !input.trim()) }}
                    onClick={sendMessage}
                    disabled={isTyping || !input.trim()}
                  >
                    {isTyping ? "Sending…" : "Send"}
                  </button>
                </div>
              </div>
            </section>
            <p style={{ ...text.small, marginTop: -space.md }}>{TRUST_NOTE}</p>

            <JDMatcher resumeData={resumeData} />
            <p style={{ ...text.small, marginTop: -space.md }}>{TRUST_NOTE}</p>
          </aside>
        </div>
      </main>
    </div>
  );
}

const styles = {
  pdfActions: { display: "flex", gap: space.sm, flexWrap: "wrap", marginTop: space.sm },
  columns: { display: "grid", gap: space.xxl, alignItems: "start" },
  contact: { ...text.small, fontSize: 14, color: color.inkMuted, display: "flex", flexWrap: "wrap", overflowWrap: "anywhere" },
  sep: { margin: `0 ${space.sm}px`, color: color.inkSubtle },
  section: { ...ui.stack(space.md), paddingTop: space.xl, borderTop: `1px solid ${color.border}` },
  sectionHead: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: space.md, flexWrap: "wrap" },
  pills: { display: "flex", flexWrap: "wrap", gap: space.sm },
  timeline: { listStyle: "none", margin: 0, padding: 0, borderLeft: `1px solid ${color.borderStrong}`, marginLeft: 5 },
  timelineItem: { position: "relative", paddingLeft: space.xl, paddingBottom: space.xl },
  timelineDot: {
    position: "absolute", left: -6, top: 6, width: 11, height: 11, borderRadius: "50%",
    background: color.surface, border: `2px solid ${color.accent}`,
  },
  expHeader: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: space.md, flexWrap: "wrap" },
  duration: { fontFamily: font.mono, fontSize: 13, color: color.inkSubtle, whiteSpace: "nowrap" },
  bullets: { margin: `${space.sm}px 0 0`, paddingLeft: 18, display: "flex", flexDirection: "column", gap: space.xs },
  tech: { fontFamily: font.mono, fontSize: 12, color: color.inkSubtle, margin: 0 },
};
