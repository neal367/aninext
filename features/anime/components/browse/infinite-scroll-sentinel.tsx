"use client";

import { useEffect, useEffectEvent, useRef } from "react";

import { Spinner } from "@/components/ui/spinner";

/**
 * The load-more trigger at the end of the grid.
 *
 * Observing a sentinel instead of the scroll position is what makes this cheap:
 * one IntersectionObserver, re-subscribed only when loading or the error state
 * changes. An Effect Event reads the latest callback without making it a
 * subscription dependency (writing a ref during render is not allowed).
 */
export function InfiniteScrollSentinel({
  onLoadMore,
  onRetry,
  isLoading,
  error,
  noun = "anime",
}: {
  onLoadMore: () => void;
  onRetry: () => void;
  isLoading: boolean;
  error: unknown;
  noun?: string | undefined;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const loadMore = useEffectEvent(() => onLoadMore());

  useEffect(() => {
    const el = ref.current;
    if (!el || isLoading || error) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMore();
      },
      { rootMargin: "600px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [error, isLoading]);

  return (
    <div ref={ref} aria-busy={isLoading} className="flex min-h-20 items-center justify-center py-8">
      {error ? (
        <div className="flex items-center gap-3" role="alert">
          <span className="text-sm text-muted-foreground">Couldn&apos;t load more {noun}.</span>
          <button
            type="button"
            onClick={onRetry}
            className="min-h-10 cursor-pointer rounded-[2px] px-1 font-mono text-[0.8125rem] font-semibold uppercase tracking-[0.1em] text-signal hover:text-foreground focus-ring"
          >
            Try again
          </button>
        </div>
      ) : isLoading ? (
        <Spinner className="size-5" />
      ) : (
        <button
          type="button"
          onClick={onLoadMore}
          className="min-h-11 cursor-pointer rounded-[2px] px-2 font-mono text-[0.8125rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground focus-ring"
        >
          Load more {noun}
        </button>
      )}
    </div>
  );
}
