// useMediaQuery.js — re-render when a CSS media query starts or stops matching.
import { useEffect, useState } from "react";
import { layout } from "./theme.js";

export function useMediaQuery(query) {
  const get = () => typeof window !== "undefined" && window.matchMedia(query).matches;
  const [matches, setMatches] = useState(get);

  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);

  return matches;
}

// True below the stacking breakpoint (800px).
export const useIsNarrow = () => useMediaQuery(`(max-width: ${layout.breakpoint - 1}px)`);
