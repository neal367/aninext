"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { scrollToInstant } from "@/lib/scroll-restore";

const MAX_RESTORE_RETRIES = 5;
const RESTORE_RETRY_DELAY_MS = 2500;
/**
 * Frames to keep retrying the scroll while appended pages finish laying out.
 *
 * Restoring depth means mounting N pages whose cards arrive as promises; the
 * document only becomes tall enough to hold the saved offset once they land.
 * Two seconds was not enough for a five-page restore, so this is a generous
 * ceiling that still terminates: the loop exits as soon as the position is
 * reached or the document can no longer grow.
 */
const MAX_SCROLL_RESTORE_FRAMES = 900;
/**
 * How long the restored position is defended against the browser's own restore.
 *
 * The browser applies a history entry's remembered offset at an unpredictable
 * point after the route commits — sometimes well over a second on a restored
 * list whose images are still loading. This window only re-asserts on drift and
 * stops at the cap, so it never fights the reader's own scrolling for long.
 */
const RESTORE_HOLD_INTERVAL_MS = 100;
const RESTORE_HOLD_TICKS = 50;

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
  const holdTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  const cancelRestore = useCallback(() => {
    interrupted.current = true;
    if (holdTimer.current) {
      clearInterval(holdTimer.current);
      holdTimer.current = null;
    }
  }, []);

  // A reader who scrolls, taps, or presses a paging key during the replay has
  // taken over the viewport. Stop re-asserting the saved offset immediately:
  // otherwise the hold timer and the loading pages fight their scroll.
  useEffect(() => {
    if (targetPages === null && scrollY <= 0) return;

    const onScrollIntent = () => cancelRestore();
    const onKeyDown = (event: KeyboardEvent) => {
      if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(event.key)) {
        cancelRestore();
      }
    };
    const options = { passive: true, capture: true } as const;

    window.addEventListener("wheel", onScrollIntent, options);
    window.addEventListener("touchstart", onScrollIntent, options);
    window.addEventListener("touchmove", onScrollIntent, options);
    window.addEventListener("pointerdown", onScrollIntent, options);
    window.addEventListener("keydown", onKeyDown, true);

    return () => {
      window.removeEventListener("wheel", onScrollIntent, options);
      window.removeEventListener("touchstart", onScrollIntent, options);
      window.removeEventListener("touchmove", onScrollIntent, options);
      window.removeEventListener("pointerdown", onScrollIntent, options);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [cancelRestore, scrollY, targetPages]);

  useEffect(() => {
    return () => {
      if (holdTimer.current) clearInterval(holdTimer.current);
    };
  }, []);

  /**
   * Restore the saved offset once the document is actually tall enough.
   *
   * Setting the position the moment the last page *starts* loading is not
   * enough: the cards are promises, so the document is still short and the
   * browser clamps the scroll to whatever fits, landing mid-list (5935 saved,
   * 1423 restored in a real browser). Retry across frames while the document
   * can still grow, then give up so a truncated list cannot spin here.
   */
  const scrollToSaved = useCallback(
    (attempt = 0) => {
      if (scrollY <= 0 || interrupted.current) return;

      // Only the end of the document is definitive: until it is tall enough to
      // hold the saved offset, any scroll is clamped to whatever currently fits
      // and the position would be recorded short (7936 became 1014 when the
      // last page's cards had not laid out yet). Wait for the height instead of
      // writing a position the document cannot hold.
      const documentHeight = document.documentElement.scrollHeight;
      const canHoldPosition = documentHeight - window.innerHeight >= scrollY;
      if (!canHoldPosition) {
        if (attempt < MAX_SCROLL_RESTORE_FRAMES) {
          requestAnimationFrame(() => scrollToSaved(attempt + 1));
        }
        return;
      }

      if (Math.abs(window.scrollY - scrollY) > 8) scrollToInstant(scrollY);
      if (Math.abs(window.scrollY - scrollY) < 8) return;
      if (attempt >= MAX_SCROLL_RESTORE_FRAMES) return;

      requestAnimationFrame(() => scrollToSaved(attempt + 1));
    },
    [scrollY],
  );

  const finish = useCallback(
    (pageCount: number) => {
      done.current = true;
      busy.current = false;
      syncPage(pageCount);

      // The reader interacted while the replay was loading. Keep the depth
      // cursor in sync, but never move the viewport after that.
      if (interrupted.current) return;

      scrollToSaved();

      // Hold the position for a moment after landing.
      //
      // The browser applies its own remembered offset for the history entry
      // some frames after the route commits, so a restore that lands first can
      // still be overwritten (observed intermittently: 3887 saved, 1014 shown).
      // Re-asserting for a short window closes that race and then stops — the
      // reader's own scrolling is never fought after that.
      let holds = 0;
      holdTimer.current = setInterval(() => {
        if (interrupted.current) {
          if (holdTimer.current) clearInterval(holdTimer.current);
          holdTimer.current = null;
          return;
        }
        holds += 1;
        const drifted = Math.abs(window.scrollY - scrollY) > 8;
        if (drifted) scrollToSaved();
        if (holds >= RESTORE_HOLD_TICKS) {
          if (holdTimer.current) clearInterval(holdTimer.current);
          holdTimer.current = null;
        }
      }, RESTORE_HOLD_INTERVAL_MS);
    },
    [scrollToSaved, scrollY, syncPage],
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
