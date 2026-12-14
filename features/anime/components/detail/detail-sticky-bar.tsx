"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { MediaImage } from "@/components/ui/media-image";
import { cn } from "@/lib/utils";

import { MediaScore } from "../shared/media-score";

import type { Route } from "next";

/**
 * Immersive detail chrome: once the poster hero has scrolled away, a slim
 * fixed bar (under the site header) carries cover, title, score, and the
 * section anchors — the page always answers "where am I, what's next"
 * without scrolling back up. Replaces the in-flow anchor nav on anime and
 * manga detail pages. Visibility is intersection-driven (no scroll
 * listener): the sentinel sits at the top of the detail container, just
 * below the hero.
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
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry ? !entry.isIntersecting : false),
      // 112px = site header (56) + this bar (56): show once the sentinel
      // has scrolled underneath the bar's resting position.
      { rootMargin: "-112px 0px 0px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div ref={sentinelRef} aria-hidden="true" className="h-px" />
      <div
        aria-hidden={!visible}
        className={cn(
          "fixed inset-x-0 top-14 z-40 border-b border-border-soft bg-background/85 backdrop-blur-2xl transition-all duration-300 motion-reduce:transition-none",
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
            className="min-w-0 shrink-0 font-serif text-base leading-tight text-foreground transition-colors hover:text-signal focus-ring sm:text-lg"
          >
            <span className="block max-w-[38vw] truncate sm:max-w-xs">{title}</span>
          </Link>
          {score !== undefined && (
            <MediaScore score={score} className="shrink-0 text-xs text-muted-foreground" />
          )}
          {items.length > 1 && (
            <nav
              aria-label="On this page"
              className="no-scrollbar ml-auto flex min-w-0 items-center gap-1 overflow-x-auto"
            >
              {items.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className="shrink-0 rounded-[2px] px-2.5 py-2 font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:bg-surface-1 hover:text-foreground focus-ring"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          )}
        </div>
      </div>
    </>
  );
}
