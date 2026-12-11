// Brand.jsx — the shared top bar used on every screen.
import { color, font, layout, space } from "../theme.js";

export default function Brand({ right = null, tag = null }) {
  return (
    <header style={styles.bar}>
      <div style={styles.inner}>
        <div style={styles.left}>
          <span style={styles.name}><span style={styles.logo} aria-hidden="true">◈</span>ResumeOS</span>
          <span style={styles.by}>by Gaurangi</span>
          {tag && <span style={styles.tag}>{tag}</span>}
        </div>
        {right && <div style={styles.right}>{right}</div>}
      </div>
    </header>
  );
}

const styles = {
  bar: {
    background: color.surface,
    borderBottom: `1px solid ${color.border}`,
  },
  inner: {
    maxWidth: layout.maxWidth, margin: "0 auto",
    padding: `${space.md}px ${space.lg}px`,
    display: "flex", alignItems: "center", justifyContent: "space-between",
    gap: space.md, flexWrap: "wrap",
  },
  left: { display: "flex", alignItems: "baseline", gap: space.sm, flexWrap: "wrap", minWidth: 0 },
  name: { fontFamily: font.display, fontSize: 19, fontWeight: 600, color: color.ink },
  logo: { color: color.accent, marginRight: 6 },
  by: { fontSize: 13, color: color.inkSubtle },
  tag: {
    fontFamily: font.mono, fontSize: 11, letterSpacing: "0.04em", textTransform: "uppercase",
    color: color.inkMuted, border: `1px solid ${color.border}`, borderRadius: 999,
    padding: "2px 8px", marginLeft: space.xs,
  },
  right: { display: "flex", alignItems: "center", gap: space.sm, flexWrap: "wrap" },
};
