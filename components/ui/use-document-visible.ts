"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

function getSnapshot(): boolean {
  return document.visibilityState === "visible";
}

// Server/prerender and hydration always start visible, matching the markup the
// server emits; a hidden tab corrects itself immediately after subscribing.
function getServerSnapshot(): boolean {
  return true;
}

/** Tracks whether the tab is visible, hydration-safe and re-render cheap. */
export function useDocumentVisible(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
