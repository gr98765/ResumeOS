// ApiKeyGate.jsx — Asks user for their own free Groq API key
// Key is stored in sessionStorage (cleared when tab closes, sent only to Groq)
// This means zero API costs for the app owner — users use their own free quota

import { useState } from "react";
import Brand from "./Brand.jsx";
import { color, font, radius, space, text, ui, disabled } from "../theme.js";

export default function ApiKeyGate({ onKeySubmit }) {
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    const trimmed = key.trim();
    if (!trimmed) { setError("Please enter your API key."); return; }
    if (!trimmed.startsWith("gsk_")) { setError("That doesn't look like a valid Groq key. It should start with 'gsk_'."); return; }

    // Quick validation — test the key with a tiny API call
    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${trimmed}`
          },
          body: JSON.stringify({
            model: "openai/gpt-oss-120b",
            max_tokens: 5,
            messages: [{ role: "user", content: "hi" }]
          })
        }
      );
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error?.message || "Invalid key");
      }
      // Key works! Store in sessionStorage and proceed
      sessionStorage.setItem("groq_api_key", trimmed);
      onKeySubmit(trimmed);
    } catch (err) {
      setError(`Key error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={ui.page}>
      <Brand />
      <main style={styles.main}>
        <div style={ui.card}>
          <div style={ui.stack(space.sm)}>
            <h1 style={{ ...text.h1, fontSize: 28 }}>Enter your Groq API key</h1>
            <p style={text.muted}>
              ResumeOS uses Groq AI, which is free and needs no credit card. Getting a key takes about two minutes.
            </p>
          </div>

          <ol style={styles.steps}>
            <li>Go to <a href="https://console.groq.com" target="_blank" rel="noreferrer" style={styles.link}>console.groq.com</a></li>
            <li>Click “Create API key” and copy it</li>
            <li>Paste it below and click Continue</li>
          </ol>

          <label htmlFor="groq-key" style={{ ...text.label, display: "block", marginBottom: space.sm }}>API key</label>
          <div style={styles.inputRow}>
            <input
              id="groq-key"
              type="password"
              placeholder="gsk_..."
              value={key}
              onChange={(e) => { setKey(e.target.value); setError(""); }}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
              style={{ ...ui.input, flex: "1 1 200px", width: "auto", fontFamily: font.mono, fontSize: 14 }}
              disabled={loading}
            />
            <button
              style={{ ...ui.buttonPrimary, ...disabled(loading || !key.trim()) }}
              onClick={handleSubmit}
              disabled={loading || !key.trim()}
            >
              {loading ? "Checking..." : "Continue"}
            </button>
          </div>

          {error && <p style={{ ...ui.errorBox, marginTop: space.md }} role="alert">{error}</p>}

          <p style={{ ...text.small, marginTop: space.lg }}>
            Your key is kept only in this browser tab's session storage and is cleared when you close the tab.
            It is sent only to Groq.
          </p>

          <div style={styles.infoBox}>
            <h2 style={{ ...text.h3, marginBottom: space.xs }}>Why do I need my own key?</h2>
            <p style={{ ...text.small, color: color.inkMuted }}>
              ResumeOS is a free, open-source portfolio project. Instead of charging users or hiding costs,
              it uses your own free Groq quota directly.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

const styles = {
  main: { maxWidth: 560, margin: "0 auto", padding: `${space.xxl * 1.5}px ${space.lg}px` },
  steps: { ...text.body, paddingLeft: 20, margin: `${space.xl}px 0`, display: "flex", flexDirection: "column", gap: space.xs },
  link: { color: color.accent, fontWeight: 500 },
  inputRow: { display: "flex", gap: space.sm, flexWrap: "wrap" },
  infoBox: {
    marginTop: space.xl, background: color.surfaceMuted, borderRadius: radius.sm,
    padding: `${space.md}px ${space.lg}px`,
  },
};
