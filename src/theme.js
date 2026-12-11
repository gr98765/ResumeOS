// theme.js — design tokens and shared inline style objects.
// Dark navy palette. Colour is used for meaning only (status), never decoration.
// Contrast notes are measured against the card colour (#111A2E).

export const color = {
  bg: "#0B1220",          // page background
  surface: "#111A2E",     // cards
  surfaceMuted: "#16223B",// raised surfaces (inputs, skeletons, assistant bubbles)
  ink: "#E6EBF5",         // primary text   (~14:1)
  inkMuted: "#93A0BC",    // secondary text (~6.6:1)
  inkSubtle: "#93A0BC",   // tertiary text uses the muted tone so it stays >= 4.5:1
  border: "#24324F",      // card borders
  borderStrong: "#33446A",// inputs and dividers that need to be seen
  accent: "#2DD4BF",      // teal           (~9:1)
  accentHover: "#5EEAD4",
  accentSoft: "#12302F",  // tinted fill for accent surfaces
  onAccent: "#0B1220",    // text on teal buttons and bubbles (~10:1)

  // Status (each >= 4.5:1 on its soft background)
  strong: "#34D399",
  strongSoft: "#0F2A22",
  weak: "#FBBF24",
  weakSoft: "#2A2312",
  critical: "#F87171",
  criticalSoft: "#2C171B",
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const radius = { sm: 8, md: 12, pill: 999 };

export const font = {
  body: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  display: "'Source Serif 4', Georgia, 'Times New Roman', serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
};

export const text = {
  h1: { fontFamily: font.display, fontSize: 32, lineHeight: 1.2, fontWeight: 600, color: color.ink, margin: 0, letterSpacing: "-0.01em" },
  h2: { fontFamily: font.display, fontSize: 20, lineHeight: 1.3, fontWeight: 600, color: color.ink, margin: 0 },
  h3: { fontFamily: font.body, fontSize: 15, lineHeight: 1.4, fontWeight: 600, color: color.ink, margin: 0 },
  body: { fontFamily: font.body, fontSize: 15, lineHeight: 1.6, color: color.ink, margin: 0 },
  muted: { fontFamily: font.body, fontSize: 15, lineHeight: 1.6, color: color.inkMuted, margin: 0 },
  small: { fontFamily: font.body, fontSize: 13, lineHeight: 1.5, color: color.inkSubtle, margin: 0 },
  // mono is reserved for small numbers and labels
  label: { fontFamily: font.mono, fontSize: 12, lineHeight: 1.4, color: color.inkSubtle, letterSpacing: "0.04em", textTransform: "uppercase", margin: 0 },
  number: { fontFamily: font.mono, fontVariantNumeric: "tabular-nums" },
};

export const status = {
  strong: { label: "Strong", fg: color.strong, bg: color.strongSoft },
  weak: { label: "Weak", fg: color.weak, bg: color.weakSoft },
  critical: { label: "Critical", fg: color.critical, bg: color.criticalSoft },
};

// Muted categorical colours for the skill graph
export const categoryColor = {
  language: "#2DD4BF",
  framework: "#7C9CD6",
  tool: "#D4A95A",
  database: "#D07A9A",
  cloud: "#5FB3D9",
  ai: "#A08CD8",
  soft: "#8A94AA",
  other: "#8A94AA",
};

export const layout = {
  maxWidth: 1100,
  sidebar: 380,
  breakpoint: 800,
};

// ── Shared building blocks
export const ui = {
  page: { minHeight: "100vh", background: color.bg, color: color.ink, fontFamily: font.body },
  container: { maxWidth: layout.maxWidth, margin: "0 auto", padding: `${space.xl}px ${space.lg}px ${space.xxl * 2}px` },
  card: {
    background: color.surface,
    border: `1px solid ${color.border}`,
    borderRadius: radius.md,
    padding: space.xl,
    minWidth: 0,
  },
  stack: (gap = space.lg) => ({ display: "flex", flexDirection: "column", gap }),
  row: (gap = space.sm) => ({ display: "flex", alignItems: "center", gap, flexWrap: "wrap" }),
  buttonPrimary: {
    background: color.accent, color: color.onAccent, border: `1px solid ${color.accent}`,
    borderRadius: radius.sm, padding: `${space.sm + 2}px ${space.lg}px`,
    fontFamily: font.body, fontSize: 15, fontWeight: 600, cursor: "pointer", lineHeight: 1.2,
  },
  buttonSecondary: {
    background: color.surface, color: color.ink, border: `1px solid ${color.borderStrong}`,
    borderRadius: radius.sm, padding: `${space.sm}px ${space.md + 2}px`,
    fontFamily: font.body, fontSize: 14, fontWeight: 500, cursor: "pointer", lineHeight: 1.2,
  },
  buttonText: {
    background: "none", border: "none", padding: 0, color: color.accent,
    fontFamily: font.body, fontSize: 14, fontWeight: 500, cursor: "pointer",
  },
  input: {
    width: "100%", background: color.surface, color: color.ink,
    border: `1px solid ${color.borderStrong}`, borderRadius: radius.sm,
    padding: `${space.sm + 2}px ${space.md}px`, fontFamily: font.body, fontSize: 15, lineHeight: 1.5,
    outline: "none",
  },
  pill: {
    display: "inline-block", background: color.surfaceMuted, color: color.ink,
    border: `1px solid ${color.border}`, borderRadius: radius.pill,
    padding: `${space.xs}px ${space.md}px`, fontSize: 13, lineHeight: 1.5,
  },
  badge: (s) => ({
    display: "inline-block", background: s.bg, color: s.fg, borderRadius: radius.pill,
    padding: `2px ${space.sm + 2}px`, fontFamily: font.mono, fontSize: 12, fontWeight: 600,
    whiteSpace: "nowrap",
  }),
  errorBox: {
    background: color.criticalSoft, color: color.critical, borderRadius: radius.sm,
    padding: `${space.md}px ${space.lg}px`, fontSize: 14, lineHeight: 1.5,
  },
  skeleton: (height = 14, width = "100%") => ({
    height, width, borderRadius: 6, background: color.surfaceMuted,
    animation: "ros-pulse 1.4s ease-in-out infinite",
  }),
  divider: { height: 1, background: color.border, border: "none", margin: `${space.lg}px 0` },
};

// Disabled look for any button style
export const disabled = (on) => (on ? { opacity: 0.5, cursor: "not-allowed" } : null);

// Chat panels (candidate chat and recruiter chat share these)
export const chat = {
    wrapper: {
        ...ui.card,
        padding: 0,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        height: "min(620px, 80vh)",
        minHeight: 420,
    },
    header: {
        padding: `${space.lg}px ${space.lg}px ${space.md}px`,
        borderBottom: `1px solid ${color.border}`,
        display: "flex", flexDirection: "column", gap: space.md,
    },
    segmented: {
        display: "flex", background: color.surfaceMuted, borderRadius: radius.sm, padding: 3, gap: 2,
    },
    segment: {
        flex: 1, background: "none", border: "none", borderRadius: 6,
        padding: `${space.xs + 2}px ${space.sm}px`, fontFamily: font.body, fontSize: 14,
        fontWeight: 500, color: color.inkMuted, cursor: "pointer",
    },
    segmentActive: { background: color.border, color: color.ink },
    messages: {
        flex: 1, overflowY: "auto", padding: space.lg,
        display: "flex", flexDirection: "column", gap: space.md,
    },
    bubble: {
        maxWidth: "88%", padding: `${space.sm + 2}px ${space.md + 2}px`, borderRadius: radius.md,
        fontSize: 15, lineHeight: 1.6, overflowWrap: "anywhere",
    },
    bubbleAssistant: { background: color.surfaceMuted, color: color.ink, borderTopLeftRadius: 4 },
    bubbleUser: { background: color.accent, color: color.onAccent, borderTopRightRadius: 4 },
    bubbleError: { background: color.criticalSoft, color: color.critical },
    quickPrompts: {
        display: "flex", gap: space.xs + 2, flexWrap: "wrap",
        padding: `${space.sm}px ${space.lg}px`, borderTop: `1px solid ${color.border}`,
    },
    quickBtn: {
        background: color.surface, border: `1px solid ${color.border}`, borderRadius: 999,
        padding: `${space.xs}px ${space.md}px`, fontFamily: font.body, fontSize: 13,
        color: color.inkMuted, cursor: "pointer", textAlign: "left", maxWidth: "100%",
    },
    inputArea: { padding: `${space.sm}px ${space.lg}px ${space.lg}px`, display: "flex", flexDirection: "column", gap: space.sm },
    textarea: { ...ui.input, resize: "none" },
    inputFooter: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: space.sm },
    charCount: { fontFamily: font.mono, fontSize: 12, color: color.inkSubtle },
};

