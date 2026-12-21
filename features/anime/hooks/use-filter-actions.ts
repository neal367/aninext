"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useTransition } from "react";

import { filterParamValue, isSameFilterParam } from "../lib/filter-core";
import { currentSearch, rememberSearch } from "../lib/pending-search";
import { usePendingSearchSync } from "./use-pending-search";

import type { FilterKey } from "../lib/filter-constants";

type FilterValue = string | string[] | undefined;

export function useFilterActions() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  usePendingSearchSync();

  const navigate = useCallback(
    (params: URLSearchParams) => {
      const query = params.toString();
      rememberSearch(query);
      startTransition(() => {
        router.replace(query ? `?${query}` : "?", { scroll: false });
      });
    },
    [router, startTransition],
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

  return useMemo(
    () => ({ updateFilter, removeFilter, clearAll, isPending }),
    [updateFilter, removeFilter, clearAll, isPending],
  );
}

export type FilterActions = ReturnType<typeof useFilterActions>;
