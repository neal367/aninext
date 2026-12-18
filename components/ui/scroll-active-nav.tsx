"use client";

import { useRef } from "react";

import { useIsomorphicLayoutEffect } from "./use-isomorphic-layout-effect";

/**
 * Horizontal tab strip that keeps its active item in view.
 *
 * On narrow screens the tab row overflows and starts scrolled to the left, so
 * arriving at a far-right tab (Users, Seasonal, a future airing day, a later
 * list status) used to hide which tab was selected. Server-rendered links stay
 * untouched; this wrapper only nudges `scrollLeft` when the `[aria-current]`
 * child sits outside the visible slice.
 */
export function ScrollActiveNav({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"nav">, "ref">) {
  const ref = useRef<HTMLElement>(null);
  const lastActiveRef = useRef<HTMLElement | null>(null);

  // No dependency array: the server-rendered children update on navigation
  // while this wrapper persists, and the check is a cheap no-op when the
  // active item was already handled. Tracking the active element keeps an
  // unrelated parent re-render from snapping away a user's manual strip
  // scroll. A layout effect puts a far-right tab in view before the first
  // paint instead of scrolling the strip visibly after the page appears.
  useIsomorphicLayoutEffect(() => {
    const nav = ref.current;
    if (!nav || nav.scrollWidth <= nav.clientWidth + 1) return;
    const active = nav.querySelector<HTMLElement>("[aria-current]");
    if (!active) {
      lastActiveRef.current = null;
      return;
    }
    if (lastActiveRef.current === active) return;
    lastActiveRef.current = active;

    const navRect = nav.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    const left = activeRect.left - navRect.left + nav.scrollLeft;
    const right = left + activeRect.width;
    const visibleRight = nav.scrollLeft + nav.clientWidth;
    if (left >= nav.scrollLeft && right <= visibleRight) return;

    const centered = left - (nav.clientWidth - activeRect.width) / 2;
    nav.scrollLeft = Math.max(0, Math.min(nav.scrollWidth - nav.clientWidth, centered));
  });

  return (
    <nav ref={ref} className={className} {...props}>
      {children}
    </nav>
  );
}
