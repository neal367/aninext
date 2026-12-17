"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

// One MediaQueryList per window: getSnapshot stays cheap/consistent, and the
// change listener observes the same object `.matches` is read from. Keyed by
// the matchMedia function too so test doubles and polyfill swaps stay coherent.
const queryLists = new WeakMap<
  Window,
  { matchMedia: Window["matchMedia"]; list: MediaQueryList }
>();

function getMediaQueryList(): MediaQueryList {
  const matchMedia = window.matchMedia;
  const cached = queryLists.get(window);
  if (cached && cached.matchMedia === matchMedia) return cached.list;
  const list = matchMedia.call(window, QUERY);
  queryLists.set(window, { matchMedia, list });
  return list;
}

function subscribe(onChange: () => void) {
  const media = getMediaQueryList();
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getSnapshot() {
  return getMediaQueryList().matches;
}

function getServerSnapshot() {
  return false;
}

/** Browser motion preference as a React store — no effect, hydration-safe. */
export function usePrefersReducedMotion() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
