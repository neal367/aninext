"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition, useCallback, useEffect } from "react";

import { filterParamValue, isSameFilterParam } from "../lib/filter-core";
import {
  clearPendingSearchIfCommitted,
  currentSearch,
  forgetSearch,
  rememberSearch,
} from "../lib/pending-search";

import type { FilterKey } from "../lib/filter-constants";

type FilterValue = string | string[] | undefined;

export function useFilterActions() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  // Query state is scoped to one collection. Never carry a pending filter from
  // /anime/trending into /anime/popular after a full route change.
  useEffect(() => {
    forgetSearch();
  }, [pathname]);

  useEffect(() => {
    const clearPending = () => forgetSearch();
    window.addEventListener("popstate", clearPending);
    return () => window.removeEventListener("popstate", clearPending);
  }, []);

  // `router.replace()` is async; a second fast click must merge onto the first
  // request instead of the stale committed URL.
  useEffect(() => {
    clearPendingSearchIfCommitted(searchParams);
  }, [searchParams]);

  const navigate = useCallback(
    (params: URLSearchParams) => {
      const query = params.toString();
      rememberSearch(query);
      startTransition(() => {
        router.replace(query ? `?${query}` : "?", { scroll: false });
      });
    },
    [router],
  );

  const updateFilter = useCallback(
    (key: FilterKey, value: FilterValue) => {
      const params = new URLSearchParams(currentSearch());
      params.delete(key);
      if (value) {
        if (Array.isArray(value)) {
          value.forEach((item) => params.append(key, filterParamValue(key, item)));
        } else {
          params.set(key, filterParamValue(key, value));
        }
      }
      navigate(params);
    },
    [navigate],
  );

  const removeFilter = useCallback(
    (key: FilterKey, value?: string) => {
      const params = new URLSearchParams(currentSearch());
      if (value) {
        const values = params.getAll(key).filter((v) => !isSameFilterParam(key, v, value));
        params.delete(key);
        values.forEach((v) => params.append(key, v));
      } else {
        params.delete(key);
      }
      navigate(params);
    },
    [navigate],
  );

  const clearAll = useCallback(() => {
    navigate(new URLSearchParams());
  }, [navigate]);

  return { updateFilter, removeFilter, clearAll, isPending };
}
