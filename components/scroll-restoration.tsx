"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef } from "react";

import {
  attachScrollEntryId,
  MAX_SCROLL_ENTRIES,
  readScrollPosition,
  readScrollEntryId,
  resolveNavigationScrollAction,
  scrollEntryStorageKey,
  scrollToInstant,
  shouldRestoreInitialScroll,
  writeScrollPosition,
} from "@/lib/scroll-restore";

const SCROLL_SAVE_INTERVAL_MS = 250;
const MAX_SCROLL_RESTORE_FRAMES = 900;
const SCROLL_INTENT_KEYS = new Set([
  "ArrowDown",
  "ArrowUp",
  "PageDown",
  "PageUp",
  "Home",
  "End",
  " ",
]);

function newScrollEntryId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  );
}

function ensureHistoryEntryId(): void {
  try {
    if (readScrollEntryId(window.history.state) !== null) return;
    window.history.replaceState(
      attachScrollEntryId(window.history.state, newScrollEntryId()),
      "",
      window.location.href,
    );
  } catch {
    // Fall back to path + query storage keys when history state is immutable.
  }
}

function currentHistoryEntryKey(): string {
  return scrollEntryStorageKey(readScrollEntryId(window.history.state), window.location);
}

/**
 * Remember each route's scroll offset and restore it on back/forward.
 *
 * history.scrollRestoration is manual because the browser's own restore races
 * the browse-collection replay; without an app-side memory every back
 * navigation otherwise starts at the top. New routes start at the top, and
 * query-only navigations keep the viewport because filters refine a list in
 * place.
 */
export function ScrollRestoration() {
  return (
    <Suspense fallback={null}>
      <ScrollRestorationContent />
    </Suspense>
  );
}

function ScrollRestorationContent() {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  const scrollMemoryRef = useRef(new Map<string, number>());
  const trackedKeyRef = useRef<string | null>(null);
  const previousPathnameRef = useRef<string | null>(null);
  const pendingPopRef = useRef<string | null>(null);
  const restoringRef = useRef(false);
  const stopRestoreRef = useRef<(() => void) | null>(null);
  const pendingPersistRef = useRef<{ key: string; y: number } | null>(null);
  const persistTimerRef = useRef<number | null>(null);
  const pendingNavTimerRef = useRef<number | null>(null);

  const rememberScroll = useCallback((key: string, y: number) => {
    const memory = scrollMemoryRef.current;
    if (!memory.has(key) && memory.size >= MAX_SCROLL_ENTRIES) {
      const oldest = memory.keys().next().value;
      if (oldest !== undefined) memory.delete(oldest);
    }
    memory.set(key, y);
    pendingPersistRef.current = { key, y };
    if (persistTimerRef.current !== null) return;
    persistTimerRef.current = window.setTimeout(() => {
      persistTimerRef.current = null;
      const pending = pendingPersistRef.current;
      pendingPersistRef.current = null;
      if (pending) writeScrollPosition(pending.key, pending.y);
    }, SCROLL_SAVE_INTERVAL_MS);
  }, []);

  const flushPendingScroll = useCallback(() => {
    if (persistTimerRef.current !== null) {
      window.clearTimeout(persistTimerRef.current);
      persistTimerRef.current = null;
    }
    const pending = pendingPersistRef.current;
    pendingPersistRef.current = null;
    if (pending) writeScrollPosition(pending.key, pending.y);
  }, []);

  const stopRestore = useCallback(() => {
    const stop = stopRestoreRef.current;
    stopRestoreRef.current = null;
    restoringRef.current = false;
    stop?.();
  }, []);

  /**
   * Hold the restored offset until the destination is tall enough to contain it.
   *
   * Streamed pages arrive as shells whose cards and lists grow after the route
   * commits; calling scrollTo once would be clamped to a shorter height. Retry
   * across frames until the saved offset fits, then land instantly (the
   * document's smooth scroll-behavior would otherwise animate the jump), and
   * yield immediately if the reader touches the page or takes over scrolling.
   */
  const startRestore = useCallback(
    (target: number) => {
      stopRestore();
      let raf = 0;
      let finished = false;
      const listeners: {
        type: string;
        listener: EventListener;
        options: AddEventListenerOptions | boolean;
      }[] = [];
      const stop = () => {
        if (finished) return;
        finished = true;
        if (raf) window.cancelAnimationFrame(raf);
        for (const { type, listener, options } of listeners) {
          window.removeEventListener(type, listener, options);
        }
        if (stopRestoreRef.current === stop) {
          stopRestoreRef.current = null;
          restoringRef.current = false;
        }
      };
      const onIntent = () => stop();
      const capture = { passive: true, capture: true } as const;
      for (const type of ["wheel", "touchstart", "touchmove", "pointerdown"]) {
        const listener = onIntent as EventListener;
        window.addEventListener(type, listener, capture);
        listeners.push({ type, listener, options: capture });
      }
      const onKeyDown = (event: KeyboardEvent) => {
        if (SCROLL_INTENT_KEYS.has(event.key)) stop();
      };
      const keydownListener = onKeyDown as EventListener;
      window.addEventListener("keydown", keydownListener, true);
      listeners.push({ type: "keydown", listener: keydownListener, options: true });
      stopRestoreRef.current = stop;
      restoringRef.current = true;

      let frames = 0;
      const tick = () => {
        if (finished) return;
        if (target <= 0) {
          scrollToInstant(0);
          stop();
          return;
        }
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        if (maxScroll >= target - 1) {
          scrollToInstant(target);
          if (Math.abs(window.scrollY - target) <= 1) {
            stop();
            return;
          }
        }
        if (frames >= MAX_SCROLL_RESTORE_FRAMES) {
          stop();
          return;
        }
        frames += 1;
        raf = window.requestAnimationFrame(tick);
      };
      tick();
    },
    [stopRestore],
  );

  // Remember the current route's offset while the reader scrolls, and mark the
  // navigation as a back/forward before Next swaps the route underneath us.
  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";

    const snapshot = () => {
      const key = trackedKeyRef.current;
      if (!key || restoringRef.current) return;
      if (currentHistoryEntryKey() !== key) return;
      rememberScroll(key, window.scrollY);
    };
    const onPopState = () => {
      ensureHistoryEntryId();
      const key = currentHistoryEntryKey();
      // Hash-only moves reuse the entry; path/query changes need restoration.
      if (key === trackedKeyRef.current) return;
      flushPendingScroll();
      pendingPopRef.current = key;
    };
    const onPageHide = () => {
      snapshot();
      flushPendingScroll();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState !== "hidden") return;
      snapshot();
      flushPendingScroll();
    };

    window.addEventListener("scroll", snapshot, { passive: true });
    // Capture so the POP flag is set before Next's bubble-phase popstate
    // handler can commit the destination route synchronously.
    window.addEventListener("popstate", onPopState, true);
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("scroll", snapshot);
      window.removeEventListener("popstate", onPopState, true);
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      flushPendingScroll();
    };
  }, [flushPendingScroll, rememberScroll]);

  useEffect(() => () => stopRestore(), [stopRestore]);

  // New routes start at the top; POP navigations restore what was saved for the
  // route they return to. Query-only changes keep the viewport in place.
  //
  // The decision waits one task: Next's own popstate handler can commit the
  // destination route synchronously during event dispatch, before a popstate
  // listener registered by this effect runs. Deferring lets the listener mark
  // the navigation as POP regardless of listener order. Scroll tracking is
  // paused meanwhile because the URL no longer matches trackedKeyRef.
  useEffect(() => {
    ensureHistoryEntryId();
    const currentKey = currentHistoryEntryKey();
    if (trackedKeyRef.current === currentKey) return;

    if (trackedKeyRef.current === null) {
      trackedKeyRef.current = currentKey;
      previousPathnameRef.current = window.location.pathname;
      // A reload or a full back/forward navigation (for example returning from
      // an external site) has no app-side route transition to restore it, so
      // bring the remembered offset back here. Fresh navigations start at the
      // top.
      const navigation = performance.getEntriesByType("navigation")[0] as
        | PerformanceNavigationTiming
        | undefined;
      if (shouldRestoreInitialScroll(navigation?.type)) {
        const target = readScrollPosition(currentKey);
        if (target > 0) startRestore(target);
      }
      return;
    }

    flushPendingScroll();
    stopRestore();

    const timer = window.setTimeout(() => {
      pendingNavTimerRef.current = null;
      const key = currentHistoryEntryKey();
      if (key !== currentKey) return;

      const isPop = pendingPopRef.current === key;
      pendingPopRef.current = null;
      const nextPathname = window.location.pathname;
      const action = resolveNavigationScrollAction({
        isPop,
        previousPathname: previousPathnameRef.current,
        nextPathname,
      });
      trackedKeyRef.current = key;
      previousPathnameRef.current = nextPathname;

      if (action === "restore") {
        const target = scrollMemoryRef.current.get(key) ?? readScrollPosition(key);
        startRestore(target);
        return;
      }

      if (action === "top") {
        // A different route: jump to the top without animating through the page.
        scrollToInstant(0);
        rememberScroll(key, 0);
      } else {
        // Filters, tabs, and search pages update only the query string.
        rememberScroll(key, window.scrollY);
      }
    }, 0);
    pendingNavTimerRef.current = timer;
    return () => {
      if (pendingNavTimerRef.current === timer) {
        window.clearTimeout(timer);
        pendingNavTimerRef.current = null;
      }
    };
  }, [pathname, search, flushPendingScroll, rememberScroll, startRestore, stopRestore]);

  return null;
}
