// SuggestionChips.jsx — suggestion chips shared by the candidate and recruiter chats.
// Before the first user message: all chips are shown.
// After it: a "Show / Hide suggestions" toggle above one horizontally scrollable row.
import { useEffect, useRef, useState } from "react";
import { color, font, radius, space } from "../theme.js";

const DRAG_THRESHOLD_PX = 5;

export default function SuggestionChips({ suggestions = [], onPick, hasMessages = false }) {
  const [show, setShow] = useState(false);
  const rowRef = useRef(null);
  const drag = useRef({ active: false, startX: 0, startScroll: 0, moved: false });

  // Collapse again whenever the conversation is reset (e.g. a new chat mode)
  useEffect(() => {
    if (!hasMessages) setShow(false);
  }, [hasMessages]);

  const collapsedRow = hasMessages;           // single scrollable row once chatting
  const visible = !hasMessages || show;

  // Vertical mouse wheel scrolls the row sideways (needs a non-passive listener)
  useEffect(() => {
    const el = rowRef.current;
    if (!el || !collapsedRow) return;
    const onWheel = (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 0) return;
      const next = Math.max(0, Math.min(max, el.scrollLeft + e.deltaY));
      if (next !== el.scrollLeft) {
        e.preventDefault();
        el.scrollLeft = next;
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [collapsedRow, visible]);

  // Click-and-drag scrolling for mouse users (touch already scrolls natively)
  function onPointerDown(e) {
    if (!collapsedRow || e.pointerType !== "mouse" || e.button !== 0) return;
    drag.current = { active: true, startX: e.clientX, startScroll: rowRef.current.scrollLeft, moved: false };
  }
  function onPointerMove(e) {
    const d = drag.current;
    if (!d.active) return;
    const dx = e.clientX - d.startX;
    if (Math.abs(dx) > DRAG_THRESHOLD_PX) d.moved = true;
    if (d.moved) rowRef.current.scrollLeft = d.startScroll - dx;
  }
  function endDrag() {
    drag.current.active = false;
  }
  // A drag should not also count as a click on the chip under the pointer
  function onClickCapture(e) {
    if (drag.current.moved) {
      e.stopPropagation();
      e.preventDefault();
      drag.current.moved = false;
    }
  }

  if (!suggestions.length) return null;

  return (
    <div style={styles.area}>
      {hasMessages && (
        <button style={styles.toggle} onClick={() => setShow((v) => !v)} aria-expanded={show}>
          {show ? "Hide suggestions" : "Show suggestions"}
        </button>
      )}
      {visible && (
        <div
          ref={rowRef}
          className={collapsedRow ? "ros-no-scrollbar" : undefined}
          style={collapsedRow ? styles.row : styles.wrap}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerLeave={endDrag}
          onClickCapture={onClickCapture}
        >
          {suggestions.map((s, i) => (
            <button
              key={i}
              style={collapsedRow ? { ...styles.chip, flexShrink: 0 } : styles.chip}
              title={s}
              onClick={() => onPick?.(s)}
            >
              {s.length > 40 ? s.slice(0, 40) + "…" : s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const styles = {
  area: {
    flexShrink: 0, borderTop: `1px solid ${color.border}`,
    padding: `${space.sm}px ${space.lg}px`, display: "flex", flexDirection: "column", gap: space.xs,
  },
  toggle: {
    alignSelf: "flex-start", background: "none", border: "none", padding: 0, cursor: "pointer",
    fontFamily: font.body, fontSize: 13, color: color.accent,
  },
  // Before the first message: chips wrap so every suggestion is visible
  wrap: { display: "flex", flexWrap: "wrap", gap: space.xs + 2 },
  // After: one row, scrollable by touch, wheel and drag, scrollbar hidden
  row: {
    display: "flex", flexWrap: "nowrap", gap: space.xs + 2,
    overflowX: "auto", overflowY: "hidden", scrollbarWidth: "none", msOverflowStyle: "none",
    WebkitOverflowScrolling: "touch", cursor: "grab", userSelect: "none",
  },
  chip: {
    background: color.surface, border: `1px solid ${color.border}`, borderRadius: radius.pill,
    padding: `${space.xs}px ${space.md}px`, fontFamily: font.body, fontSize: 13, lineHeight: 1.5,
    color: color.inkMuted, cursor: "pointer", whiteSpace: "nowrap", maxWidth: "100%",
    overflow: "hidden", textOverflow: "ellipsis",
  },
};
