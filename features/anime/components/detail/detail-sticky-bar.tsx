"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { MediaImage } from "@/components/ui/media-image";
import { useIsomorphicLayoutEffect } from "@/components/ui/use-isomorphic-layout-effect";
import { subscribeWindowScroll } from "@/lib/scroll-events";
import { cn } from "@/lib/utils";

import { MediaScore } from "../shared/media-score";

import type { Route } from "next";

/**
 * Immersive detail chrome: once the poster hero has scrolled away, a slim
 * fixed bar (under the site header) carries cover, title, score, and the
 * section anchors — the page always answers "where am I, what's next"
 * without scrolling back up. Visibility and the active anchor both come from
 * one rAF-throttled scroll pass (no IntersectionObserver, which misses jump
 * scrolls like anchor links).
 */
export function DetailStickyBar({
  title,
  href,
  coverUrl,
  score,
  items,
}: {
  title: string;
  href: Route<string>;
  coverUrl?: string | undefined;
  score?: number | undefined;
  items: readonly { id: string; label: string }[];
}) {
  "use memo";
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const visibleRef = useRef(false);
  const activeIdRef = useRef<string | null>(null);

  // Layout timing keeps a restored deep scroll from painting the bar hidden
  // and fading it in a frame later.
  useIsomorphicLayoutEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;

    let sentinelTop = 0;
    let sectionTops: { id: string; top: number }[] = [];
    let layoutDirty = true;

    const measure = () => {
      const y = window.scrollY;
      sentinelTop = el.getBoundingClientRect().top + y;
      sectionTops = items.flatMap((item) => {
        const section = document.getElementById(item.id);
        if (!section) return [];
        return [{ id: item.id, top: section.getBoundingClientRect().top + y }];
      });
      layoutDirty = false;
    };

    const check = () => {
      if (layoutDirty) measure();
      const y = window.scrollY;

      const nextVisible = sentinelTop - y < 56;
      if (nextVisible !== visibleRef.current) {
        visibleRef.current = nextVisible;
        setVisible(nextVisible);
      }

      // The section whose top has crossed just below the two sticky bars
      // (56px site header + 56px bar) is the one being read. Main and sidebar
      // sections share one vertical scroll, so pick the closest crossed top
      // rather than the last item in the list — otherwise a sidebar section
      // that is also above the line would always win over the main column.
      // 176px leaves room for the 144px scroll-margin used by section anchors.
      const activeLine = 176;
      let current: string | null = null;
      let closestTop = Number.NEGATIVE_INFINITY;
      for (const section of sectionTops) {
        const top = section.top - y;
        if (top <= activeLine && top > closestTop) {
          closestTop = top;
          current = section.id;
        }
      }
      if (current !== activeIdRef.current) {
        activeIdRef.current = current;
        setActiveId(current);
      }
    };

    const invalidate = () => {
      layoutDirty = true;
      check();
    };
    const unsubscribeScroll = subscribeWindowScroll(check);
    window.addEventListener("resize", invalidate);
    const resizeObserver =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            layoutDirty = true;
            check();
          });
    resizeObserver?.observe(document.body);
    check();
    return () => {
      unsubscribeScroll();
      window.removeEventListener("resize", invalidate);
      resizeObserver?.disconnect();
    };
  }, [items]);

  return (
    <>
      <div ref={sentinelRef} aria-hidden="true" className="h-px" />
      <div
        aria-hidden={!visible}
        className={cn(
          "header-offset-smooth fixed inset-x-0 top-14 z-40 border-b border-border-soft bg-background/85 backdrop-blur-2xl transition-all duration-300 motion-reduce:transition-none",
          visible ? "visible translate-y-0 opacity-100" : "invisible -translate-y-2 opacity-0",
        )}
      >
        <div className="mx-auto flex h-14 w-full max-w-[1760px] items-center gap-3 px-4 sm:gap-4 sm:px-7 lg:px-10">
          {coverUrl && (
            <span className="relative hidden h-10 w-7 shrink-0 overflow-hidden rounded-[2px] bg-surface-2 sm:block">
              <MediaImage src={coverUrl} alt="" fill sizes="28px" className="object-cover" />
            </span>
          )}
          <Link
            href={href}
            className="min-w-0 shrink-0 rounded-[2px] font-serif text-base leading-tight text-foreground transition-colors hover:text-signal focus-ring sm:text-lg"
          >
            <span className="block max-w-[32vw] truncate sm:max-w-xs">{title}</span>
          </Link>
          {score !== undefined && (
            <MediaScore score={score} className="shrink-0 text-xs text-muted-foreground" />
          )}
          {items.length > 1 && (
            <nav
              aria-label="On this page"
              className="no-scrollbar ml-auto flex min-w-0 items-center gap-0.5 overflow-x-auto"
            >
              {items.map((item) => {
                const active = activeId === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    {...(active ? { "aria-current": "location" as const } : {})}
                    className={cn(
                      "inline-flex min-h-9 shrink-0 items-center rounded-[2px] px-2.5 font-mono text-[0.6875rem] uppercase tracking-[0.12em] transition-colors focus-ring",
                      active
                        ? "bg-signal/10 text-signal"
                        : "text-muted-foreground hover:bg-signal/10 hover:text-signal",
                    )}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>
          )}
        </div>
      </div>
    </>
  );
}
