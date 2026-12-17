"use client";

import { useFilterActions } from "../../hooks/use-filter-actions";
import { filterStateFromFilters, getActiveFilters } from "../../lib/filter-constants";
import { FilterChip } from "./filter-button";

import type { AnimeFilters } from "../../types/anime";

export function ActiveFilters({
  filters,
  providerLabel,
}: {
  filters: AnimeFilters;
  providerLabel?: string | undefined;
}) {
  "use memo";
  // The page already parsed the URL into filters, so this leaf never needs
  // useSearchParams: chips render in the server pass, and only the actions
  // (remove/clear) are client behavior.
  const activeFilters = getActiveFilters(filterStateFromFilters(filters), { providerLabel });
  const { removeFilter, clearAll, isPending } = useFilterActions();

  if (activeFilters.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="Active filters"
      aria-live="polite"
      aria-busy={isPending}
      data-pending={isPending ? "" : undefined}
      className="header-offset-active mb-4 flex flex-wrap items-center gap-2 py-3 transition-opacity data-[pending]:opacity-50 sm:sticky sm:top-[7.5rem] sm:z-30 sm:-mt-2 sm:bg-background/85 sm:backdrop-blur-2xl"
    >
      <span className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-muted-foreground">
        Active
      </span>
      {activeFilters.map((item, index) => (
        <FilterChip
          key={`${item.key}-${item.value ?? index}`}
          label={item.label}
          disabled={isPending}
          onRemove={() => removeFilter(item.key, item.value)}
        />
      ))}
      <button
        type="button"
        onClick={clearAll}
        disabled={isPending}
        className="ml-1 inline-flex min-h-9 items-center rounded-[2px] px-1 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring disabled:pointer-events-none disabled:opacity-40"
      >
        Clear
      </button>
    </div>
  );
}
