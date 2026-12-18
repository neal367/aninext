"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

import { clearPendingSearchIfCommitted, forgetSearch } from "../lib/pending-search";

/**
 * Keeps the shared pending-search buffer scoped to the current route.
 *
 * Every URL-writing filter control reads `currentSearch()` so two quick edits
 * merge before `router.replace()` commits. This hook owns the lifecycle that
 * keeps that buffer honest: forget it on an actual route transition or
 * popstate, and clear it once the committed URL catches up (or a different
 * navigation wins). Mounting a new consumer on the same route (one that
 * streamed in later) must not clear another control's in-flight edit.
 */
export function usePendingSearchSync(onRouteChange?: () => void): void {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeRef = useRef(pathname);
  const committedSearchRef = useRef<string | null>(null);

  useEffect(() => {
    if (routeRef.current === pathname) return;
    routeRef.current = pathname;
    forgetSearch();
    onRouteChange?.();
  }, [pathname, onRouteChange]);

  useEffect(() => {
    const clearPending = () => forgetSearch();
    window.addEventListener("popstate", clearPending);
    return () => window.removeEventListener("popstate", clearPending);
  }, []);

  const committedSearch = searchParams.toString();
  useEffect(() => {
    // Only a committed URL *change* can settle the buffer. Seeing the
    // pre-existing query on mount (including a consumer that streamed in while
    // another control's replace is still in flight) must leave it untouched.
    if (committedSearchRef.current === committedSearch) return;
    const previous = committedSearchRef.current;
    committedSearchRef.current = committedSearch;
    if (previous === null) return;
    clearPendingSearchIfCommitted(searchParams);
  }, [committedSearch, searchParams]);
}
