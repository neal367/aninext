"use client";

import { ChevronDownIcon } from "lucide-react";

import { SearchBar, SearchBarFallback } from "@/features/anime/components/search/search-bar";

import { useFilterActions, type FilterActions } from "../../hooks/use-filter-actions";
import { useFilterState, type FilterStateResult } from "../../hooks/use-filter-state";
import { sortOptionsForMediaType } from "../../lib/filter-constants";
import { FilterPanel } from "./filter-panel";

import type { BrowseCollection, MediaType } from "@/features/anime/types/anime";

function SortSelect({
  mediaType,
  state,
  actions,
}: {
  mediaType: MediaType;
  state: FilterStateResult;
  actions: FilterActions;
}) {
  "use memo";
  const { updateFilter, isPending } = actions;
  return (
    <label className="relative min-w-0 flex-1 sm:flex-none">
      <span className="sr-only">Sort results</span>
      <select
        aria-label="Sort results"
        value={state.state.sort ?? ""}
        disabled={isPending}
        onChange={(event) => updateFilter("sort", event.target.value || undefined)}
        className="h-11 w-full appearance-none truncate rounded-[2px] border border-border-soft bg-surface-1 pl-3 pr-8 font-mono text-[0.75rem] uppercase tracking-[0.08em] text-foreground focus-ring disabled:opacity-50 sm:w-auto sm:max-w-56"
      >
        {sortOptionsForMediaType(mediaType).map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDownIcon
        aria-hidden="true"
        className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
      />
    </label>
  );
}

/**
 * Sticky collection toolbar: one search field (desktop sidebar and mobile
 * row used to mount two copies that fought over the URL) plus sort and the
 * filter trigger. Single row on sm+ (h-16) so the active-filter stick offset
 * (56px site header + 64px toolbar) is deterministic; stacked on phones so the
 * search field keeps a usable width.
 *
 * Filter URL state and actions are derived once here and passed down to sort
 * and the filter panel, instead of each control mounting its own search-param
 * subscription and pending-query listener.
 */
export function BrowseToolbar({
  collection,
  mediaType,
}: {
  collection: BrowseCollection;
  mediaType: MediaType;
}) {
  "use memo";
  const state = useFilterState();
  const actions = useFilterActions();
  return (
    <div className="header-offset sticky top-14 z-40 -mx-4 bg-background/85 backdrop-blur-2xl sm:-mx-7 lg:-mx-10">
      <div className="mx-auto flex w-full max-w-[1760px] flex-col gap-2 px-4 py-2.5 sm:h-16 sm:flex-row sm:items-center sm:gap-3 sm:px-7 sm:py-0 lg:px-10">
        <div className="min-w-0 flex-1">
          <SearchBar mediaType={mediaType} />
        </div>
        <div className="flex items-center gap-2 sm:contents">
          <SortSelect mediaType={mediaType} state={state} actions={actions} />
          <FilterPanel
            collection={collection}
            mediaType={mediaType}
            state={state}
            actions={actions}
          />
        </div>
      </div>
    </div>
  );
}

export function BrowseToolbarSkeleton() {
  return (
    <div className="header-offset sticky top-14 z-40 -mx-4 bg-background/85 backdrop-blur-2xl sm:-mx-7 lg:-mx-10">
      <div className="mx-auto flex w-full max-w-[1760px] flex-col gap-2 px-4 py-2.5 sm:h-16 sm:flex-row sm:items-center sm:gap-3 sm:px-7 sm:py-0 lg:px-10">
        <div className="min-w-0 flex-1">
          <SearchBarFallback />
        </div>
        <div className="flex items-center gap-2 sm:contents">
          <div className="h-11 w-36 rounded-[2px] border border-border-soft bg-surface-1/40 sm:w-28" />
          <div className="h-11 w-24 shrink-0 rounded-[2px] border border-border-soft bg-surface-1/40" />
        </div>
      </div>
    </div>
  );
}
