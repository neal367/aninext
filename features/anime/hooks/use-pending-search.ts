"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";

import { clearPendingSearchIfCommitted, forgetSearch } from "../lib/pending-search";

/**
 * Keeps the shared pending-search buffer scoped to the current route.
 *
 * Every URL-writing filter control reads `currentSearch()` so two quick edits
 * merge before `router.replace()` commits. This hook owns the lifecycle that
 * keeps that buffer honest: forget it on a full route change or popstate, and
 * clear it once the committed URL catches up (or a different navigation wins).
 */
export function usePendingSearchSync(onRouteChange?: () => void): void {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    forgetSearch();
    onRouteChange?.();
  }, [pathname, onRouteChange]);

  useEffect(() => {
    const clearPending = () => forgetSearch();
    window.addEventListener("popstate", clearPending);
    return () => window.removeEventListener("popstate", clearPending);
  }, []);

  useEffect(() => {
    clearPendingSearchIfCommitted(searchParams);
  }, [searchParams]);
}
