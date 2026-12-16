import { readFilters, type SearchParamSource } from "./filter-core";

import type { AnimeFilters } from "@/features/anime/types/anime";

/**
 * Server-side door: a Server Component's `searchParams` record.
 *
 * Adapter only — `readFilters` owns what counts as a valid filter. Repeated
 * params arrive as an array here, single params as a string.
 */
function toSource(searchParams: Record<string, string | string[] | undefined>): SearchParamSource {
  const asList = (value: string | string[] | undefined): string[] => {
    if (Array.isArray(value)) return value;
    return value === undefined ? [] : [value];
  };

  return {
    get: (name) => {
      const value = searchParams[name];
      if (typeof value === "string") return value;
      return Array.isArray(value) ? (value[0] ?? null) : null;
    },
    getAll: (name) => asList(searchParams[name]),
  };
}

export function parseFilters(
  searchParams: Record<string, string | string[] | undefined>,
): AnimeFilters {
  return readFilters(toSource(searchParams));
}
