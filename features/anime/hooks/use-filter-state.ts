"use client";

import { useSearchParams } from "next/navigation";
import { useMemo } from "react";

import {
  getActiveFilters,
  getFacetFilterCount,
  getFilterState,
  type ActiveFilter,
  type FilterState,
} from "../lib/filter-constants";

export function useFilterState() {
  const searchParams = useSearchParams();
  const state = useMemo<FilterState>(() => getFilterState(searchParams), [searchParams]);
  const activeFilters = useMemo<ActiveFilter[]>(() => getActiveFilters(state), [state]);

  const groupedFilters = useMemo(() => {
    const groups: Record<string, ActiveFilter[]> = {};
    activeFilters.forEach((filter) => {
      (groups[filter.key] ??= []).push(filter);
    });
    return groups;
  }, [activeFilters]);

  const facetCount = useMemo(() => getFacetFilterCount(state), [state]);
  return useMemo(
    () => ({ state, activeFilters, groupedFilters, facetCount }),
    [state, activeFilters, groupedFilters, facetCount],
  );
}

export type FilterStateResult = ReturnType<typeof useFilterState>;
