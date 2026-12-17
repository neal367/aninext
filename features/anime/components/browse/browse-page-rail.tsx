"use client";

import { cn } from "@/lib/utils";

import { scrollToPage, useActivePage } from "../../hooks/use-active-page";

import type { RefObject } from "react";

/** How many page slots stay visible before the rail starts eliding with gaps. */
const MAX_VISIBLE_MARKERS = 7;

type Marker = number | "gap";

/**
 * Builds the visible slice of page numbers: all of them while short, otherwise
 * first, last and a window around the active page separated by gaps.
 */
function buildMarkers(pageCount: number, active: number): Marker[] {
  if (pageCount <= MAX_VISIBLE_MARKERS) {
    return Array.from({ length: pageCount }, (_, i) => i + 1);
  }

  const markers: Marker[] = [1];
  const start = Math.max(2, active - 1);
  const end = Math.min(pageCount - 1, active + 1);
  if (start > 2) markers.push("gap");
  for (let page = start; page <= end; page += 1) markers.push(page);
  if (end < pageCount - 1) markers.push("gap");
  markers.push(pageCount);
  return markers;
}

/**
 * Floating vertical page-number rail for infinite-scroll grids.
 *
 * One numbered button per loaded page, fixed at the vertical middle of the
 * right edge. The active page highlights as you scroll; clicking a number
 * scrolls to that page's first card.
 */
export function BrowsePageRail({
  pages,
  containerRef,
}: {
  pages: readonly unknown[];
  containerRef: RefObject<HTMLDivElement | null>;
}) {
  "use memo";
  const active = useActivePage(containerRef, pages);

  // One loaded page means there is nothing to jump between; keeping the rail
  // hidden also removes the lonely floating "1" on first paint.
  if (pages.length <= 1) return null;

  const markers = buildMarkers(pages.length, active);

  return (
    <nav
      className="fixed right-4 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-center gap-1 lg:flex"
      aria-label="Results pages"
    >
      {markers.map((marker, index) =>
        marker === "gap" ? (
          <span
            key={`gap-${index}`}
            className="flex size-6 items-center justify-center font-mono text-[0.8125rem] leading-none text-muted-foreground"
          >
            …
          </span>
        ) : (
          <button
            key={marker}
            type="button"
            onClick={() => scrollToPage(containerRef, marker)}
            aria-label={`Go to page ${marker}`}
            aria-current={marker === active ? "true" : undefined}
            className={cn(
              "flex size-6 cursor-pointer items-center justify-center rounded-[2px] font-mono text-[0.8125rem] tabular-nums transition-colors focus-ring",
              marker === active
                ? "bg-signal text-signal-foreground"
                : "text-muted-foreground hover:bg-surface-1 hover:text-foreground",
            )}
          >
            {marker}
          </button>
        ),
      )}
    </nav>
  );
}
