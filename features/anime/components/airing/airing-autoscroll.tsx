"use client";

import { useEffect, useRef } from "react";

/**
 * One-shot scroll to the current band on mount (today only, and only when it
 * sits well below the fold). Split out so the timeline itself can render on
 * the server; this leaf owns the sole DOM/effect work.
 */
export function AiringAutoScroll({ targetId }: { targetId: string | null }) {
  const done = useRef(false);

  useEffect(() => {
    if (!targetId || done.current) return;
    const element = document.getElementById(targetId);
    if (element && element.getBoundingClientRect().top > window.innerHeight * 0.82) {
      done.current = true;
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [targetId]);

  return null;
}
