"use client";

import { useEffect, useState, type RefObject } from "react";

/** Sticky header height, so "below the line" is the intersection test. */
const PAGINATION_HEADER_OFFSET = 80;

/**
 * Tracks which page of the grid is currently at the top of the viewport.
 *
 * The active page is the lowest page number with a card below the sticky-header
 * line. The shrunken root makes "intersecting" mean "below the line", so no
 * rect reads are needed — just the minimum of the visible set. Every card is
 * observed (not just each page's first) so mid-page positions, e.g. right after
 * a restore jump, always resolve instead of freezing.
 *
 * A MutationObserver re-observes on Suspense resolution, which swaps skeleton
 * nodes for real cards without changing the page list — that would otherwise
 * orphan the observation set and leave a stale highlight.
 */
export function useActivePage(
  containerRef: RefObject<HTMLDivElement | null>,
  pages: readonly unknown[],
): number {
  const [active, setActive] = useState(1);
  const pageCount = pages.length;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // Cards, not pages, are observed. Two visible cards from one page mean that
    // page must stay active when either card later leaves the viewport.
    const visible = new Map<number, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        let changed = false;
        for (const entry of entries) {
          const page = Number((entry.target as HTMLElement).dataset["page"]);
          if (!Number.isSafeInteger(page)) continue;
          if (entry.isIntersecting) {
            visible.set(page, (visible.get(page) ?? 0) + 1);
            changed = true;
          } else {
            const count = (visible.get(page) ?? 0) - 1;
            if (count > 0) visible.set(page, count);
            else if (visible.delete(page)) changed = true;
          }
        }
        // Empty = grid fully out of view: keep the previous highlight.
        if (!changed || visible.size === 0) return;
        const next = Math.min(...visible.keys());
        setActive((prev) => (prev === next ? prev : next));
      },
      // Shrink the viewport to below the sticky header so entries and exits fire
      // exactly when a card crosses the header line.
      { rootMargin: `-${PAGINATION_HEADER_OFFSET + 1}px 0px 0px 0px`, threshold: 0 },
    );

    let raf = 0;
    const observeAll = () => {
      raf = 0;
      observer.disconnect();
      visible.clear();
      el.querySelectorAll("[data-page]").forEach((card) => observer.observe(card));
    };
    observeAll();

    const mo = new MutationObserver(() => {
      if (!raf) raf = requestAnimationFrame(observeAll);
    });
    mo.observe(el, { childList: true, subtree: true });

    return () => {
      mo.disconnect();
      observer.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
    // pages identity (not just length): backfill swaps replace skeleton nodes
    // with real cards, which must be (re-)observed to keep the highlight live.
  }, [containerRef, pages]);

  return pageCount === 0 ? 1 : Math.min(active, pageCount);
}

/** Scroll so the requested page's first card sits just under the sticky header. */
export function scrollToPage(containerRef: RefObject<HTMLDivElement | null>, page: number): void {
  const target = containerRef.current?.querySelector(`[data-page="${page}"]`);
  if (!target) return;
  const top = target.getBoundingClientRect().top + window.scrollY - PAGINATION_HEADER_OFFSET;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
}
