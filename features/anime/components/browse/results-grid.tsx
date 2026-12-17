"use client";

import { useCallback, useEffect, useRef, type ReactNode, type RefObject } from "react";

import { subscribeWindowScroll } from "@/lib/scroll-events";
import { cn } from "@/lib/utils";

import { writeBrowseState } from "../../lib/browse-session";
import { MEDIA_GRID_CLASS } from "../shared/media-grid";

/** sessionStorage is synchronous and disk-backed; do not write it per frame. */
const SCROLL_SAVE_INTERVAL_MS = 250;

/**
 * The single grid all appended pages share, plus scroll-position persistence.
 *
 * One container (not one per page) is what lets page N's first cards continue
 * page N-1's last row. The scroll saver rides on this permanently mounted node
 * via a ref callback rather than a window subscription with an effect, and is
 * throttled because it writes sessionStorage.
 */
export function ResultsGrid({
  children,
  containerRef,
  storageKey,
  label = "Anime results",
}: {
  children: ReactNode;
  containerRef: RefObject<HTMLDivElement | null>;
  storageKey: string;
  label?: string | undefined;
}) {
  "use memo";
  // Whether this grid is still the page the reader is looking at.
  //
  // Guards against saving a position that belongs to the *next* page. Neither a
  // pathname comparison nor history state works here: the App Router leaves
  // history.state.key undefined, and on "back" the pathname is the browse route
  // again. A popstate means the history entry is being left, which is exactly
  // the signal needed, and it fires before the incoming page's scroll events.
  // Once the reader navigates away, this grid must not record another position.
  // It deliberately starts false and is never reset: the component is unmounted
  // by the route change that sets it.
  const leavingRef = useRef(false);

  useEffect(() => {
    // Capture the position at the moment navigation starts.
    //
    // Everything else here is defeated by ordering. Clicking a card pushes the
    // new route, and the window then scrolls to the new page's top while this
    // component is still mounted and still listening — so the last value written
    // was the *next* page's scroll (1014), not the offset the reader left
    // (7936). Snapshotting in the capture phase, before any of that happens, and
    // locking out further writes is the only point where the answer is still
    // correct.
    const lockAndSnapshot = () => {
      if (leavingRef.current) return;
      leavingRef.current = true;
      writeBrowseState(storageKey, { y: window.scrollY });
    };

    const onClickCapture = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const anchor = (event.target as HTMLElement | null)?.closest("a[href]");
      if (!anchor || anchor.getAttribute("href")?.startsWith("#")) return;
      if (anchor.getAttribute("target") === "_blank") return;
      lockAndSnapshot();
    };

    document.addEventListener("click", onClickCapture, { capture: true, passive: true });
    return () => document.removeEventListener("click", onClickCapture, { capture: true });
  }, [storageKey]);

  const trackScrollRef = useCallback(
    (_node: HTMLDivElement | null) => {
      if (!_node) return;

      let timer: ReturnType<typeof setTimeout> | null = null;
      let lastY = window.scrollY;

      const save = () => {
        timer = null;
        // A pending throttle must not fire after navigation started: by then
        // `lastY` holds the incoming page's scroll, and writing it would undo
        // the snapshot taken at click time.
        if (leavingRef.current) return;
        writeBrowseState(storageKey, { y: lastY });
      };

      const onScroll = () => {
        // Ignore positions recorded after this grid stops being the current
        // route. Navigation pushes the new URL *before* React unmounts this
        // component, so the incoming route's own scroll events (and the
        // window's reset toward the top) arrived while we were still mounted
        // and were saved as if the reader had scrolled there — which is how a
        // 8000px position came back as 604.
        if (leavingRef.current) return;

        lastY = window.scrollY;
        // Throttled write during the scroll, then a trailing write once it
        // settles, so the stored offset is always a position the reader
        // actually reached.
        if (timer) return;
        timer = setTimeout(save, SCROLL_SAVE_INTERVAL_MS);
      };

      const unsubscribe = subscribeWindowScroll(onScroll);

      return () => {
        unsubscribe();
        if (timer) clearTimeout(timer);
        // No write at teardown on purpose: by the time this runs the route has
        // already changed, so any position readable here belongs to the next
        // page. The trailing write above already captured the settled offset.
      };
    },
    [storageKey],
  );

  const mergedRef = useCallback(
    (node: HTMLDivElement | null) => {
      containerRef.current = node;
      return trackScrollRef(node);
    },
    [containerRef, trackScrollRef],
  );

  return (
    <div ref={mergedRef} className={cn(MEDIA_GRID_CLASS, "lg:mr-8")} role="list" aria-label={label}>
      {children}
    </div>
  );
}
