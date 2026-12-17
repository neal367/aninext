"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  bindScrollIntent,
  restoreScrollPosition,
  type ScrollRestoreHandle,
} from "@/lib/scroll-restore";

const MAX_RESTORE_RETRIES = 5;
const RESTORE_RETRY_DELAY_MS = 2500;
/** Re-assert the offset for this long against the browser's own restore. */
const RESTORE_HOLD_MS = 5000;
const RESTORE_HOLD_TICK_MS = 100;
/** Landing tolerance: a few pixels of layout rounding are close enough. */
const RESTORE_TOLERANCE_PX = 8;

interface RestoreOptions {
  /** Page count saved from the previous visit, already capped, or null. */
  targetPages: number | null;
  /** Scroll offset saved from the previous visit. */
  scrollY: number;
  /** Pages currently mounted. */
  loadedPages: number;
  hasMore: boolean;
  loadPage: (page: number) => Promise<{ hasMore: boolean } | void>;
  setHasMore: (hasMore: boolean) => void;
  syncPage: (page: number) => void;
}

function setScrollRestoration(mode: "auto" | "manual"): void {
  try {
    history.scrollRestoration = mode;
  } catch {
    // unsupported — the browser's default behaviour is fine
  }
}

/**
 * Refills a restored collection back to its saved depth, then jumps to the
 * saved scroll position.
 *
 * Direct `loadPage` calls deliberately skip the sentinel's scroll cooldown:
 * page data is cache-warm (`use cache` plus stale-while-revalidate profiles),
 * so each page is one fast roundtrip at natural pace rather than 800ms apart.
 * Cold-cache misses still fetch sequentially, which stays inside the degraded
 * upstream limit. Manual scroll restoration is held while this runs so the
 * browser does not fight the progressive reload; failures back off and retry,
 * then finish partial — the sentinel's manual retry remains as backup.
 *
 * Returns the retry tick, which re-runs the chained load.
 */
export function useBrowseRestore({
  targetPages,
  scrollY,
  loadedPages,
  hasMore,
  loadPage,
  setHasMore,
  syncPage,
}: RestoreOptions) {
  const done = useRef(false);
  const busy = useRef(false);
  const attempts = useRef(0);
  const interrupted = useRef(false);
  const restoreRef = useRef<ScrollRestoreHandle | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const cancelRestore = useCallback(() => {
    interrupted.current = true;
    restoreRef.current?.cancel();
    restoreRef.current = null;
  }, []);

  // A reader who scrolls, taps, or presses a paging key during the replay has
  // taken over the viewport. Stop re-asserting the saved offset immediately:
  // otherwise the hold timer and the loading pages fight their scroll.
  useEffect(() => {
    if (targetPages === null && scrollY <= 0) return;
    return bindScrollIntent(cancelRestore);
  }, [cancelRestore, scrollY, targetPages]);

  // Stop an in-flight rAF/hold timer on unmount without flipping `interrupted`:
  // StrictMode's setup/cleanup/setup cycle runs this during mount and must not
  // disable the real restore that follows.
  useEffect(
    () => () => {
      restoreRef.current?.cancel();
      restoreRef.current = null;
    },
    [],
  );

  const finish = useCallback(
    (pageCount: number) => {
      done.current = true;
      busy.current = false;
      syncPage(pageCount);

      // The reader interacted while the replay was loading. Keep the depth
      // cursor in sync, but never move the viewport after that.
      if (interrupted.current) return;

      restoreRef.current?.cancel();
      restoreRef.current = restoreScrollPosition(scrollY, {
        tolerance: RESTORE_TOLERANCE_PX,
        holdMs: RESTORE_HOLD_MS,
        holdTickMs: RESTORE_HOLD_TICK_MS,
        listenForIntent: false,
      });
    },
    [scrollY, syncPage],
  );

  useEffect(() => {
    // Restoring a position is meaningful only once pages exist; on a first-ever
    // visit both are null/0 and this is a no-op.
    if (targetPages === null && scrollY <= 0) return;
    if (done.current) return;

    setScrollRestoration("manual");

    // Even with nothing left to load (the list is already deep enough, or the
    // saved offset is beyond the end) the position still has to be applied.
    if (loadedPages >= (targetPages ?? 0) || targetPages === null || !hasMore) {
      finish(loadedPages);
      return;
    }
    if (busy.current) return;

    busy.current = true;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    loadPage(loadedPages + 1).then(
      (result) => {
        // The restore path bypasses loadMore (and its hasMore bookkeeping), so
        // the flag has to be applied here or the sentinel outlives the list.
        if (result) setHasMore(result.hasMore);
        // Appending changed loadedPages, which retriggers this effect.
        if (!cancelled) busy.current = false;
      },
      () => {
        if (cancelled) return;
        attempts.current += 1;
        if (attempts.current > MAX_RESTORE_RETRIES) {
          finish(loadedPages);
          return;
        }
        timer = setTimeout(() => {
          busy.current = false;
          setRetryTick((tick) => tick + 1);
        }, RESTORE_RETRY_DELAY_MS);
      },
    );

    return () => {
      cancelled = true;
      busy.current = false;
      if (timer) clearTimeout(timer);
      // Restoration is intentionally left manual past this point too: this
      // cleanup runs on every re-render of the chained load, and handing
      // control back to the browser mid-restore is what let it scroll the
      // restored list away (see finish()).
    };
  }, [targetPages, scrollY, loadedPages, hasMore, loadPage, retryTick, finish, setHasMore]);
}
