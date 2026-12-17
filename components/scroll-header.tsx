"use client";

import { useEffect } from "react";

import { nextHeaderVisibility, type HeaderVisibility } from "@/lib/header-visibility";
import { subscribeWindowScroll } from "@/lib/scroll-events";

/**
 * Hides the sticky site header on downward scroll and reveals it on upward
 * scroll (or near the top). Toggles a DOM attribute instead of React state so
 * scrolling never re-renders the shell; CSS animates the slide and shifts
 * header-anchored sticky toolbars up with it.
 */
export function ScrollHeader() {
  useEffect(() => {
    const root = document.documentElement;
    let lastY = Math.max(0, window.scrollY);
    let visibility: HeaderVisibility = "visible";

    const apply = () => {
      const y = Math.max(0, window.scrollY);
      const next = nextHeaderVisibility(visibility, lastY, y);
      lastY = y;
      if (next === visibility) return;
      visibility = next;
      if (visibility === "hidden") root.dataset["headerHidden"] = "true";
      else delete root.dataset["headerHidden"];
    };

    const unsubscribe = subscribeWindowScroll(apply);
    apply();
    return () => {
      unsubscribe();
      delete root.dataset["headerHidden"];
    };
  }, []);

  return null;
}
