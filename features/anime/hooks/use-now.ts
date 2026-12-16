"use client";

import { useCallback, useSyncExternalStore } from "react";

let now = Date.now() / 1000;
let listeners: Array<() => void> = [];
let intervalId: ReturnType<typeof setInterval> | null = null;

function refresh() {
  const next = Date.now() / 1000;
  if (next === now) return;
  now = next;
  listeners.forEach((listener) => listener());
}

function subscribe(callback: () => void) {
  // Refresh the shared clock for a late subscriber: `now` is otherwise only
  // written by the 30s interval, so a component mounting 29s into a tick would
  // paint a countdown up to 30s stale. Updating before returning also lets
  // useSyncExternalStore's post-subscribe snapshot check correct that paint.
  refresh();
  listeners = [...listeners, callback];

  if (!intervalId) {
    intervalId = setInterval(refresh, 30_000);
  }

  return () => {
    listeners = listeners.filter((l) => l !== callback);
    if (listeners.length === 0 && intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
  };
}

function getSnapshot() {
  return now;
}

/**
 * The clock used for "live / next / aired" labels and countdowns.
 *
 * Returns epoch seconds, refreshed every 30s. `initialNow` must be the
 * request-time timestamp serialized by the Server Component: hydration uses it
 * as the server snapshot so markup matches, then the post-subscribe snapshot
 * check swaps in the live browser clock. Reading a module-level server clock
 * instead froze at process start and disagreed with the browser whenever a
 * long-lived server or a schedule boundary crossed.
 */
export function useNow(initialNow: number) {
  const getServerSnapshot = useCallback(() => initialNow, [initialNow]);
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
