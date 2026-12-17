"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const LOAD_COOLDOWN_MS = 800;

type InfiniteScrollOptions = {
  maxItems?: number;
  itemsPerPage?: number;
  initialHasMore?: boolean;
};

function isPageResult(value: unknown): value is { hasMore: boolean } {
  return (
    typeof value === "object" &&
    value !== null &&
    "hasMore" in value &&
    typeof value.hasMore === "boolean"
  );
}

export function useInfiniteScroll<T>(
  loadPage: (page: number) => Promise<T | void>,
  opts: InfiniteScrollOptions = {},
) {
  // Plain pending state, not useTransition: page appends are background data
  // loads, and wrapping them in a React Transition made React start a View
  // Transition on every append, which snapshotted the named sticky header and
  // dropped its backdrop blur for a beat.
  const [isPending, setIsPending] = useState(false);
  const [hasMore, setHasMore] = useState(opts.initialHasMore ?? true);
  const [error, setError] = useState<unknown>(null);
  const loadingRef = useRef(false);
  const lastLoadRef = useRef(0);
  const cooldownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pageRef = useRef(1);
  const loadMoreRef = useRef<() => void>(() => {});

  const clearCooldown = useCallback(() => {
    if (cooldownTimerRef.current) {
      clearTimeout(cooldownTimerRef.current);
      cooldownTimerRef.current = null;
    }
  }, []);

  // Only the cooldown timer needs unmount cleanup. State updates after
  // unmount are silent no-ops (React 18+), so no mounted guard is needed.
  useEffect(() => clearCooldown, [clearCooldown]);

  // A cooldown may span a state change (e.g. hasMore flips to false after the
  // last page settles); clear it so a stale closure can never fire a request.
  useEffect(() => {
    if (!hasMore) clearCooldown();
  }, [hasMore, clearCooldown]);

  const loadMore = useCallback(() => {
    if (!hasMore || loadingRef.current) return;

    const now = Date.now();
    const elapsed = now - lastLoadRef.current;
    if (elapsed < LOAD_COOLDOWN_MS) {
      if (!cooldownTimerRef.current) {
        cooldownTimerRef.current = setTimeout(() => {
          cooldownTimerRef.current = null;
          loadMoreRef.current();
        }, LOAD_COOLDOWN_MS - elapsed);
      }
      return;
    }

    const nextPage = pageRef.current + 1;
    if (opts.maxItems && opts.itemsPerPage && nextPage * opts.itemsPerPage > opts.maxItems) {
      setHasMore(false);
      return;
    }

    lastLoadRef.current = now;
    pageRef.current = nextPage;
    loadingRef.current = true;
    setIsPending(true);
    setError(null);

    void (async () => {
      try {
        const result = await loadPage(nextPage);
        if (isPageResult(result)) setHasMore(result.hasMore);
      } catch (cause) {
        // Keep the failed page available for retry instead of skipping it on
        // the next intersection or retry attempt.
        pageRef.current = nextPage - 1;
        setError(cause);
      } finally {
        loadingRef.current = false;
        setIsPending(false);
      }
    })();
  }, [hasMore, loadPage, opts.itemsPerPage, opts.maxItems]);

  useEffect(() => {
    loadMoreRef.current = loadMore;
  }, [loadMore]);

  const retry = useCallback(() => {
    setError(null);
    loadMore();
  }, [loadMore]);

  // Fast-forward the page cursor when pages were filled outside loadMore
  // (restore path) so the sentinel continues after them instead of
  // re-walking already-loaded pages.
  const syncPage = useCallback((page: number) => {
    pageRef.current = Math.max(pageRef.current, page);
  }, []);

  return { isPending, hasMore, error, setHasMore, loadMore, retry, syncPage };
}
