// JDMatcher.jsx — Paste a JD and see how well the resume matches
// Used on the Recruiter view — honest scoring, not inflated

import { useState } from "react";
import { jdMatch, JD_MIN_CHARS, JD_MAX_CHARS } from "../gemini.js";
import { color, font, radius, space, status, text, ui, disabled } from "../theme.js";

export default function JDMatcher({ resumeData }) {
  const [jd, setJd] = useState("");
  const [state, setState] = useState("idle");
  const [result, setResult] = useState(null);
  const [errorMsg, setError] = useState("");

  const jdLength = jd.trim().length;
  const jdTooShort = jdLength < JD_MIN_CHARS;

  async function handleMatch() {
    if (jdTooShort) return;
    setState("loading");
    try {
      const data = await jdMatch(resumeData, jd);
      setResult(data);
      setState("done");
    } catch (err) {
      setError(err.message);
      setState("error");
    }
  }

  const tone = result
    ? result.overallMatch >= 70 ? status.strong
      : result.overallMatch >= 45 ? status.weak
        : status.critical
    : status.strong;

  const firstName = resumeData.name?.split(" ")[0] || "the candidate";

  return (
    <section style={{ ...ui.card, ...ui.stack(space.lg) }} aria-label="Job description match">
      <div style={ui.stack(space.xs)}>
        <h2 style={text.h2}>Job description match</h2>
        <p style={text.small}>Paste a job description to see how well {firstName}'s resume lines up.</p>
      </div>

      {/* Input area */}
      {state !== "done" && (
        <div style={ui.stack(space.sm)}>
          <textarea
            aria-label="Job description"
            style={{ ...ui.input, resize: "vertical", minHeight: 120 }}
            value={jd}
            onChange={e => setJd(e.target.value.slice(0, JD_MAX_CHARS))}
            maxLength={JD_MAX_CHARS}
            placeholder="Paste the full job description here…"
            rows={5}
            disabled={state === "loading"}
          />
          <div style={styles.charCount}>
            {jd.length}/{JD_MAX_CHARS} characters
            {jdTooShort && ` · at least ${JD_MIN_CHARS} needed`}
          </div>
          <div>
            <button
              style={{ ...ui.buttonPrimary, ...disabled(jdTooShort || state === "loading") }}
              onClick={handleMatch}
              disabled={jdTooShort || state === "loading"}
            >
              {state === "loading" ? "Comparing…" : "Compare with resume"}
            </button>
          </div>

          {state === "loading" && (
            <div style={{ ...ui.stack(space.sm), marginTop: space.sm }} aria-busy="true">
              <p style={text.small} role="status">Comparing the resume with the job description…</p>
              <div style={ui.skeleton(32, 80)} />
              <div style={ui.skeleton(12, "90%")} />
              <div style={ui.skeleton(12, "70%")} />
            </div>
          )}

          {state === "error" && (
            <div style={{ ...ui.errorBox, ...styles.errorRow }} role="alert">
              <span>{errorMsg}</span>
              <button style={{ ...ui.buttonSecondary, ...disabled(jdTooShort) }} onClick={handleMatch} disabled={jdTooShort}>Retry</button>
            </div>
          )}
        </div>
      )}

      {/* Results */}
      {state === "done" && result && (
        <div style={ui.stack(space.lg)}>
          <div style={styles.scoreRow}>
            <div style={styles.bigScore}>
              {result.overallMatch}<span style={styles.pct}>%</span>
            </div>
            <div style={ui.stack(space.xs)}>
              {result.level && <span style={ui.badge({ fg: color.inkMuted, bg: color.surfaceMuted })}>{result.level}</span>}
              <span style={{ ...text.h3, color: tone.fg }}>
                {result.overallMatch >= 70 ? "Strong match" : result.overallMatch >= 45 ? "Partial match" : "Weak match"}
              </span>
            </div>
          </div>

          {result.verdict && <p style={text.body}>{result.verdict}</p>}
          <p style={styles.caption}>
            AI-generated estimate based on semantic comparison, not a guarantee.
          </p>

          {result.standoutPoints?.length > 0 && (
            <Group title="Stand-out points">
              <ul style={styles.list}>
                {result.standoutPoints.map((s, i) => <li key={i} style={text.body}>{s}</li>)}
              </ul>
            </Group>
          )}

          {result.strongMatches?.length > 0 && (
            <Group title="Strong matches" accent={status.strong.fg}>
              {result.strongMatches.map((m, i) => (
                <Item key={i} title={m.skill} detail={m.evidence} />
              ))}
            </Group>
          )}

          {result.partialMatches?.length > 0 && (
            <Group title="Partial matches" accent={status.weak.fg}>
              {result.partialMatches.map((m, i) => (
                <Item key={i} title={m.skill} detail={m.evidence} />
              ))}
            </Group>
          )}

          {result.gaps?.length > 0 && (
            <Group title="Gaps" accent={status.critical.fg}>
              {result.gaps.map((g, i) => (
                <div key={i} style={styles.gapRow}>
                  <span style={text.body}>{g.skill}</span>
                  {g.importance && (
                    <span style={ui.badge(g.importance === "critical" ? status.critical : status.weak)}>
                      {g.importance}
                    </span>
                  )}
                </div>
              ))}
            </Group>
          )}

          {result.interviewFocus?.length > 0 && (
            <Group title="Interview focus areas">
              <ul style={styles.list}>
                {result.interviewFocus.map((f, i) => <li key={i} style={text.body}>{f}</li>)}
              </ul>
            </Group>
          )}

          <div>
            <button style={ui.buttonSecondary} onClick={() => { setState("idle"); setJd(""); setResult(null); }}>
              Try a different job description
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function Group({ title, accent, children }) {
  return (
    <div style={{ ...styles.group, borderLeftColor: accent || color.border }}>
      <h3 style={{ ...text.h3, marginBottom: space.sm }}>{title}</h3>
      <div style={ui.stack(space.sm)}>{children}</div>
    </div>
  );
}

function Item({ title, detail }) {
  return (
    <div>
      <div style={{ ...text.body, fontWeight: 500 }}>{title}</div>
      {detail && <div style={text.small}>{detail}</div>}
    </div>
  );
}

const styles = {
  charCount: { fontFamily: font.mono, fontSize: 12, color: color.inkSubtle },
  errorRow: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: space.md, flexWrap: "wrap" },
  scoreRow: { display: "flex", alignItems: "center", gap: space.lg, flexWrap: "wrap" },
  bigScore: { fontFamily: font.display, fontSize: 56, fontWeight: 600, lineHeight: 1, color: color.ink, fontVariantNumeric: "tabular-nums" },
  pct: { fontFamily: font.mono, fontSize: 20, color: color.inkSubtle, marginLeft: 2 },
  caption: { ...text.small, fontStyle: "italic" },
  group: { borderLeft: "3px solid", paddingLeft: space.md, borderRadius: radius.sm / 4 },
  list: { margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: space.xs },
  gapRow: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: space.sm, flexWrap: "wrap" },
};
