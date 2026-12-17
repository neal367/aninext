"use client";

import { useEffect, useRef } from "react";

/**
 * One-shot scroll to the current band on mount (today only, and only when it
 * sits well below the fold). Split out so the timeline itself can render on
 * the server; this leaf owns the sole DOM/effect work.
 *
 * The target is captured on mount on purpose: when the clock advances and the
 * "first upcoming" band changes later, a live dependency would scroll the page
 * out from under a reader mid-list. A smooth scroll is skipped when the user
 * prefers reduced motion, matching the rest of the navigation chrome.
 */
export function AiringAutoScroll({ targetId }: { targetId: string | null }) {
  const initialTargetRef = useRef(targetId);

  useEffect(() => {
    const id = initialTargetRef.current;
    if (!id) return;
    const element = document.getElementById(id);
    if (!element || element.getBoundingClientRect().top <= window.innerHeight * 0.82) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, []);

  return null;
}
