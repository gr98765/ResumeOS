// ResumeAnalyser.jsx — Multi-dimension bullet scoring with STAR breakdown
import { useState } from "react";
import { analyseResume } from "../gemini.js";
import { labelCounts, dimensionStats, dimensionPasses, qualityLabel, THRESHOLDS } from "../utils/scoring.js";
import { color, font, radius, space, status, text, ui } from "../theme.js";

const dimensionLabels = {
  actionVerb: "Action verb",
  hasMetric: "Metric",
  hasImpact: "Impact",
  isSpecific: "Specific",
  goodLength: "Length",
  starComplete: "STAR",
  hasBuzzwords: "No buzzwords",
};

const dimensionHelp = {
  actionVerb: "Starts with a strong past-tense verb",
  hasMetric: "Contains a number, percentage or measurable quantity already in the bullet",
  hasImpact: "States an outcome or benefit",
  isSpecific: "Names a tool, technology or concrete task",
  goodLength: "12-30 words",
  starComplete: "Both the action and the result are present",
  hasBuzzwords: "Negative check: passes when there is no vague filler (\"responsible for\", \"team player\", \"hard-working\")",
};

const qualityTone = (score) => (score >= 70 ? status.strong : score >= 45 ? status.weak : status.critical);

function ScoringInfo() {
  const [open, setOpen] = useState(false);
  return (
    <div style={styles.infoPanel}>
      <button style={ui.buttonText} onClick={() => setOpen(o => !o)} aria-expanded={open}>
        {open ? "Hide" : "Show"} how scoring works
      </button>
      {open && (
        <div style={{ ...ui.stack(space.sm), marginTop: space.md }}>
          <p style={text.muted}>
            The AI only answers 7 yes/no checks for each bullet. Everything else is calculated from those checks. One point per check passed:
          </p>
          <ul style={styles.infoList}>
            {Object.keys(dimensionLabels).map(key => (
              <li key={key}><code style={styles.code}>{key}</code> {dimensionHelp[key]}</li>
            ))}
          </ul>
          <p style={text.muted}>
            Each bullet's label comes from its points: Strong {THRESHOLDS.strong.min}-{THRESHOLDS.strong.max} · Weak {THRESHOLDS.weak.min}-{THRESHOLDS.weak.max} · Critical {THRESHOLDS.critical.min}-{THRESHOLDS.critical.max}.
            The overall score is the share of all checks passed across all bullets: points earned ÷ (7 × number of bullets) × 100.
          </p>
          <p style={text.muted}>
            This is an AI-assisted quality estimate, not a real ATS result.
          </p>
        </div>
      )}
    </div>
  );
}

export default function ResumeAnalyser({ resumeData }) {
  const [state, setState] = useState("idle");
  const [analysis, setAnalysis] = useState(null);
  const [openBullet, setOpenBullet] = useState(null);
  const [applied, setApplied] = useState({});
  const [errorMsg, setErrorMsg] = useState("");

  async function handleAnalyse() {
    setState("loading");
    try {
      const result = await analyseResume(resumeData);
      setAnalysis(result);
      setState("done");
    } catch (err) {
      setErrorMsg(err.message);
      setState("error");
    }
  }

  const counts = analysis ? labelCounts(analysis.bullets) : null;
  const stats = analysis ? dimensionStats(analysis.bullets) : null;
  const bulletCount = analysis ? analysis.bullets.length : 0;

  if (state === "idle") return (
    <section style={{ ...ui.card, ...styles.idle }}>
      <div style={{ ...ui.stack(space.xs), flex: "1 1 260px" }}>
        <h2 style={text.h2}>Resume quality</h2>
        <p style={text.muted}>
          Check every bullet for action verbs, metrics, impact, specificity, length, STAR structure and filler words.
        </p>
      </div>
      <button style={ui.buttonPrimary} onClick={handleAnalyse}>
        Analyse my resume
      </button>
    </section>
  );

  if (state === "loading") return (
    <section style={{ ...ui.card, ...ui.stack(space.lg) }} aria-busy="true">
      <div style={ui.stack(space.xs)}>
        <h2 style={text.h2}>Resume quality</h2>
        <p style={text.muted} role="status">Checking every bullet against 7 criteria. This takes about 30 seconds.</p>
      </div>
      <div style={ui.skeleton(40, 96)} />
      <div style={ui.stack(space.sm)}>
        <div style={ui.skeleton(12, "100%")} />
        <div style={ui.skeleton(12, "85%")} />
        <div style={ui.skeleton(12, "70%")} />
      </div>
    </section>
  );

  if (state === "error") return (
    <section style={{ ...ui.card, ...ui.stack(space.md) }}>
      <h2 style={text.h2}>Resume quality</h2>
      <p style={ui.errorBox} role="alert">{errorMsg}</p>
      <div><button style={ui.buttonSecondary} onClick={handleAnalyse}>Retry</button></div>
    </section>
  );

  if (bulletCount === 0) return (
    <section style={{ ...ui.card, ...ui.stack(space.md) }}>
      <h2 style={text.h2}>Resume quality</h2>
      <p style={text.muted}>No experience bullets were found in this resume, so there is nothing to score.</p>
      <div><button style={ui.buttonSecondary} onClick={() => setState("idle")}>Back</button></div>
    </section>
  );

  const tone = qualityTone(analysis.overallScore);

  return (
    <div style={ui.stack(space.lg)}>

      {/* Score overview */}
      <section style={{ ...ui.card, ...ui.stack(space.xl) }}>
        <div style={styles.overviewHead}>
          <h2 style={text.h2}>Resume quality</h2>
          <button style={ui.buttonSecondary} onClick={() => setState("idle")}>Re-run</button>
        </div>

        <div style={styles.scoreRow}>
          <div style={styles.bigScore}>
            {analysis.overallScore}
            <span style={styles.scoreMax}>/100</span>
          </div>
          <div style={ui.stack(space.xs)}>
            <span style={{ ...text.h3, color: tone.fg }}>
              {qualityLabel(analysis.overallScore).replace(/^./, c => c.toUpperCase())}
            </span>
            <span style={text.muted}>
              {counts.strong} strong · {counts.weak} weak · {counts.critical} critical
              {" "}across {bulletCount} bullets
            </span>
          </div>
        </div>

        {/* Dimension stats */}
        <div>
          <div style={{ ...text.label, marginBottom: space.sm }}>Bullets passing each check</div>
          <div style={styles.statsGrid}>
            {Object.entries(dimensionLabels).map(([key, label]) => (
              <div key={key} style={styles.statCell}>
                <span style={styles.statNum}>{stats[key]}<span style={styles.statOf}>/{bulletCount}</span></span>
                <span style={text.small}>{label}</span>
              </div>
            ))}
          </div>
        </div>

        {(analysis.topStrengths?.length > 0 || analysis.topIssues?.length > 0) && (
          <div style={styles.insights}>
            {analysis.topStrengths?.length > 0 && (
              <div style={ui.stack(space.xs)}>
                <h3 style={text.h3}>Strengths</h3>
                <ul style={styles.list}>
                  {analysis.topStrengths.map((s, i) => <li key={i} style={text.muted}>{s}</li>)}
                </ul>
              </div>
            )}
            {analysis.topIssues?.length > 0 && (
              <div style={ui.stack(space.xs)}>
                <h3 style={text.h3}>Top issues</h3>
                <ul style={styles.list}>
                  {analysis.topIssues.map((s, i) => <li key={i} style={text.muted}>{s}</li>)}
                </ul>
              </div>
            )}
          </div>
        )}

        <ScoringInfo />
      </section>

      {/* Bullet list */}
      <section style={ui.stack(space.sm)}>
        <h2 style={{ ...text.h2, marginBottom: space.xs }}>Bullet-by-bullet breakdown</h2>

        {analysis.bullets.map((item, i) => {
          const cfg = status[item.label] || status.weak;
          const isOpen = openBullet === i;
          const wasApplied = applied[i];
          const dims = item.dimensions || {};

          return (
            <div key={i} style={{ ...styles.bulletCard, borderColor: isOpen ? color.borderStrong : color.border }}>

              {/* Header row */}
              <button
                style={styles.bulletRow}
                onClick={() => setOpenBullet(isOpen ? null : i)}
                aria-expanded={isOpen}
              >
                <span style={ui.badge(cfg)}>{cfg.label} {item.points}/7</span>
                <span style={{ ...styles.bulletText, color: wasApplied ? color.inkSubtle : color.ink, textDecoration: wasApplied ? "line-through" : "none" }}>
                  {item.original}
                </span>
                <span style={styles.rowMeta}>
                  {item.company && <span>{item.company}</span>}
                  <span aria-hidden="true">{isOpen ? "Hide" : "Details"}</span>
                </span>
              </button>

              {/* Dimension checks */}
              <div style={styles.dimRow}>
                {Object.entries(dimensionLabels).map(([key, label]) => {
                  const pass = dimensionPasses(key, dims[key]);
                  return (
                    <span key={key} style={{ ...styles.dimPill, color: pass ? color.strong : color.critical }}>
                      {label}: {pass ? "pass" : "miss"}
                    </span>
                  );
                })}
              </div>

              {/* Expanded drawer */}
              {isOpen && (
                <div style={styles.drawer}>

                  <div style={ui.stack(space.xs)}>
                    <div style={text.label}>Why {cfg.label.toLowerCase()}</div>
                    <p style={text.body}>{item.reason || "No reason was given."}</p>
                  </div>

                  {item.starBreakdown && (
                    <div style={ui.stack(space.xs)}>
                      <div style={text.label}>STAR breakdown</div>
                      <div style={styles.starGrid}>
                        {Object.entries(item.starBreakdown).map(([key, val]) => (
                          <div key={key} style={styles.starItem}>
                            <div style={{ ...text.label, marginBottom: space.xs }}>{key}</div>
                            <div style={{ ...text.body, fontSize: 14, color: val ? color.ink : color.inkSubtle }}>{val || "Not found in bullet"}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {item.label !== "strong" && (
                    <div style={ui.stack(space.sm)}>
                      <div style={text.label}>Suggested rewrite</div>
                      <div style={styles.rewriteBox}>{item.rewrite}</div>
                      <div>
                        <button
                          style={wasApplied ? { ...ui.buttonSecondary, cursor: "default", color: color.inkMuted } : ui.buttonSecondary}
                          onClick={() => {
                            setApplied(prev => ({ ...prev, [i]: true }));
                            navigator.clipboard.writeText(item.rewrite).catch(() => { });
                          }}
                        >
                          {wasApplied ? "Copied to clipboard" : "Copy rewrite"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}

const styles = {
  idle: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: space.lg, flexWrap: "wrap" },
  overviewHead: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: space.md, flexWrap: "wrap" },
  scoreRow: { display: "flex", alignItems: "center", gap: space.xl, flexWrap: "wrap" },
  bigScore: { fontFamily: font.display, fontSize: 64, fontWeight: 600, lineHeight: 1, color: color.ink, fontVariantNumeric: "tabular-nums" },
  scoreMax: { fontFamily: font.mono, fontSize: 18, color: color.inkSubtle, marginLeft: 4 },
  statsGrid: {
    display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))",
    border: `1px solid ${color.border}`, borderRadius: radius.sm, overflow: "hidden",
    gap: 1, background: color.border,
  },
  statCell: { background: color.surface, padding: `${space.md}px ${space.md}px`, display: "flex", flexDirection: "column", gap: 2 },
  statNum: { fontFamily: font.mono, fontSize: 18, fontWeight: 600, color: color.ink, fontVariantNumeric: "tabular-nums" },
  statOf: { fontSize: 13, fontWeight: 400, color: color.inkSubtle },
  insights: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: space.xl },
  list: { margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: space.xs },
  infoPanel: { borderTop: `1px solid ${color.border}`, paddingTop: space.lg },
  infoList: { ...text.muted, margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: space.xs },
  code: { fontFamily: font.mono, fontSize: 13, color: color.ink, background: color.surfaceMuted, borderRadius: 4, padding: "1px 5px", marginRight: 4 },
  bulletCard: {
    background: color.surface, border: `1px solid ${color.border}`,
    borderRadius: radius.sm, overflow: "hidden", transition: "border-color 0.15s",
  },
  bulletRow: {
    width: "100%", display: "flex", alignItems: "flex-start", gap: space.md, flexWrap: "wrap",
    padding: `${space.md}px ${space.lg}px`, background: "none", border: "none",
    textAlign: "left", cursor: "pointer", fontFamily: font.body,
  },
  bulletText: { flex: "1 1 240px", fontSize: 15, lineHeight: 1.6, minWidth: 0 },
  rowMeta: { display: "flex", gap: space.md, fontSize: 13, color: color.inkSubtle, whiteSpace: "nowrap" },
  dimRow: { display: "flex", flexWrap: "wrap", gap: `${space.xs}px ${space.md}px`, padding: `0 ${space.lg}px ${space.md}px` },
  dimPill: { fontFamily: font.mono, fontSize: 12 },
  drawer: {
    borderTop: `1px solid ${color.border}`, padding: space.lg,
    display: "flex", flexDirection: "column", gap: space.lg, background: color.bg,
  },
  starGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: space.sm },
  starItem: { background: color.surface, border: `1px solid ${color.border}`, borderRadius: radius.sm, padding: `${space.sm + 2}px ${space.md}px` },
  rewriteBox: {
    ...text.body, background: color.surface, border: `1px solid ${color.border}`,
    borderLeft: `3px solid ${color.accent}`, borderRadius: radius.sm, padding: `${space.md}px ${space.lg}px`,
  },
};
