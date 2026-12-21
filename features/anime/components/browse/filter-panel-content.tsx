"use client";

import { ChevronDownIcon, SearchIcon, XIcon } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";

import { cn } from "@/lib/utils";

import { TAG_RANK_OPTIONS, isMultiFilter } from "../../lib/filter-constants";
import {
  buildFilterSections,
  prepareFilterSections,
  type FilterSectionDef,
} from "../../lib/filter-sections";
import { EntityPicker } from "../search/entity-picker";
import { AdultContentFilter } from "./adult-content-filter";
import { FilterChip, FilterOptionGrid } from "./filter-button";
import { TagFilter } from "./tag-filter";

import type { useFilterActions } from "../../hooks/use-filter-actions";
import type { useFilterState } from "../../hooks/use-filter-state";
import type {
  BrowseCollection,
  ExternalLinkSourceOption,
  MediaType,
  TagOption,
} from "@/features/anime/types/anime";

const NO_PROVIDERS: readonly ExternalLinkSourceOption[] = [];

export function FilterPanelContent({
  genres,
  tags,
  providers = NO_PROVIDERS,
  collection,
  mediaType = "ANIME",
  state,
  actions,
}: {
  genres: readonly string[];
  tags: TagOption[];
  providers?: readonly ExternalLinkSourceOption[];
  collection: BrowseCollection;
  mediaType?: MediaType;
  state: ReturnType<typeof useFilterState>;
  actions: ReturnType<typeof useFilterActions>;
}) {
  "use memo";
  const { state: filterState } = state;
  const { updateFilter, removeFilter, clearAll, isPending } = actions;
  const entityActive = Boolean(filterState.studio || filterState.character);
  const [adultOpen, setAdultOpen] = useState(true);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const normalizedQuery = deferredQuery.trim().toLowerCase();
  const facetsDisabled = isPending || entityActive;

  const matchesQuery = (label: string) => label.toLowerCase().includes(normalizedQuery);

  const providerLabel = providers.find(
    (provider) => String(provider.id) === filterState.provider,
  )?.site;
  const summaryFilters = state.activeFilters.map((item) =>
    item.key === "provider" && providerLabel ? { ...item, label: providerLabel } : item,
  );

  const { essentials, refine } = useMemo(
    () =>
      buildFilterSections({
        genres,
        providers,
        collection,
        mediaType,
        filterState,
      }),
    [collection, filterState, genres, mediaType, providers],
  );

  const countOf = (section: FilterSectionDef) =>
    isMultiFilter(section.key) ? section.selected.length : Number(Boolean(section.selected[0]));

  const preparedEssentials = useMemo(
    () => prepareFilterSections(essentials, normalizedQuery),
    [essentials, normalizedQuery],
  );
  const preparedRefine = useMemo(
    () => prepareFilterSections(refine, normalizedQuery),
    [refine, normalizedQuery],
  );

  const matchingTags = useMemo(() => {
    if (!normalizedQuery) return tags;
    const matches = (label: string) => label.toLowerCase().includes(normalizedQuery);
    return tags.filter(
      (tag) => matches(tag.name) || (tag.category ? matches(tag.category) : false),
    );
  }, [normalizedQuery, tags]);
  const tagsVisible =
    tags.length > 0 &&
    (!normalizedQuery ||
      matchesQuery("Tags") ||
      matchesQuery("Exclude tags") ||
      matchingTags.length > 0);
  const excludeTagsVisible =
    tags.length > 0 &&
    (!normalizedQuery ||
      matchesQuery("Exclude tags") ||
      matchesQuery("Tags") ||
      matchingTags.length > 0);
  const tagQuery =
    normalizedQuery && (matchesQuery("Tags") || matchesQuery("Exclude tags")) ? "" : deferredQuery;
  const studioVisible = !normalizedQuery || matchesQuery("Studio");
  const characterVisible = !normalizedQuery || matchesQuery("Character");
  const tagRankVisible =
    (filterState.tag.length > 0 || !normalizedQuery) &&
    (!normalizedQuery || matchesQuery("Tag relevance") || matchesQuery("Tag rank"));
  const adultVisible =
    !normalizedQuery ||
    matchesQuery("Adult content") ||
    matchesQuery("Include mature") ||
    matchesQuery("18+");

  const essentialsCount = preparedEssentials.reduce((sum, section) => sum + countOf(section), 0);
  const refineCount = preparedRefine.reduce((sum, section) => sum + countOf(section), 0);
  const catalogCount =
    Number(Boolean(filterState.studio)) +
    Number(Boolean(filterState.character)) +
    filterState.tag.length +
    filterState.tagExclude.length +
    Number(Boolean(filterState.tagRank)) +
    Number(filterState.isAdult);

  const catalogVisible =
    studioVisible ||
    characterVisible ||
    tagsVisible ||
    excludeTagsVisible ||
    tagRankVisible ||
    adultVisible;
  const hasVisibleResults =
    preparedEssentials.length > 0 ||
    preparedRefine.length > 0 ||
    (normalizedQuery ? catalogVisible : true);

  const isGroupOpen = (title: string, count: number) => {
    if (normalizedQuery) return true;
    return openGroups[title] ?? (title === "Essentials" || count > 0);
  };

  const toggleGroup = (title: string, count: number) => {
    if (normalizedQuery) return;
    setOpenGroups((previous) => ({
      ...previous,
      [title]: !(previous[title] ?? (title === "Essentials" || count > 0)),
    }));
  };

  const toggleFor = (section: FilterSectionDef) => (value: string) => {
    if (facetsDisabled) return;
    if (!isMultiFilter(section.key)) {
      updateFilter(section.key, value || undefined);
      return;
    }
    const next = section.selected.includes(value)
      ? section.selected.filter((item) => item !== value)
      : [...section.selected, value];
    updateFilter(section.key, next.length ? next : undefined);
  };

  const renderFacet = (section: FilterSectionDef) => (
    <FacetBlock key={section.key} label={section.label} count={countOf(section)}>
      <FilterOptionGrid
        options={section.options}
        selected={section.selected}
        onToggle={toggleFor(section)}
        scroll={section.scroll}
        disabled={facetsDisabled}
        {...(section.selectionLimit !== undefined
          ? { selectionLimit: section.selectionLimit }
          : {})}
      />
    </FacetBlock>
  );

  return (
    <div className="px-4 pb-4">
      <div className="sticky top-0 z-10 -mx-4 border-b border-border-soft/60 bg-background/95 px-4 pb-3 pt-3 backdrop-blur-xl">
        <label className="relative block">
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find a filter or tag…"
            aria-label="Find a filter or tag"
            autoComplete="off"
            className="h-10 w-full rounded-[2px] border border-border-soft bg-surface-1 pl-8 pr-9 font-mono text-[0.8125rem] text-foreground placeholder:text-muted-foreground focus-ring"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear filter search"
              className="absolute right-1 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-[2px] text-muted-foreground transition-colors hover:text-foreground focus-ring"
            >
              <XIcon className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </label>

        {summaryFilters.length > 0 && (
          <div
            role="group"
            aria-label="Selected filters"
            className="mt-2.5 flex flex-wrap items-center gap-1.5"
          >
            {summaryFilters.map((item, index) => (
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
              className="ml-0.5 inline-flex min-h-8 items-center rounded-[2px] px-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring disabled:opacity-40"
            >
              Clear all
            </button>
          </div>
        )}
      </div>

      {normalizedQuery && !hasVisibleResults ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          No filters match “{query.trim()}”.
        </p>
      ) : (
        <>
          {preparedEssentials.length > 0 && (
            <PanelGroup
              title="Essentials"
              count={essentialsCount}
              open={isGroupOpen("Essentials", essentialsCount)}
              onToggle={() => toggleGroup("Essentials", essentialsCount)}
            >
              {preparedEssentials.map(renderFacet)}
            </PanelGroup>
          )}
          {preparedRefine.length > 0 && (
            <PanelGroup
              title="Refine"
              count={refineCount}
              open={isGroupOpen("Refine", refineCount)}
              onToggle={() => toggleGroup("Refine", refineCount)}
            >
              {preparedRefine.map(renderFacet)}
            </PanelGroup>
          )}
          {catalogVisible && (
            <PanelGroup
              title="Catalog & tags"
              count={catalogCount}
              open={isGroupOpen("Catalog & tags", catalogCount)}
              onToggle={() => toggleGroup("Catalog & tags", catalogCount)}
            >
              {studioVisible && (
                <FacetBlock label="Studio" count={filterState.studio ? 1 : 0}>
                  <EntityPicker
                    kind="studio"
                    label="Studio"
                    selectedId={filterState.studio}
                    disabled={isPending}
                    onClear={() => removeFilter("studio")}
                  />
                </FacetBlock>
              )}
              {characterVisible && (
                <FacetBlock label="Character" count={filterState.character ? 1 : 0}>
                  <EntityPicker
                    kind="character"
                    label="Character"
                    selectedId={filterState.character}
                    disabled={isPending}
                    onClear={() => removeFilter("character")}
                  />
                </FacetBlock>
              )}
              {entityActive && (studioVisible || characterVisible) && (
                <p className="text-xs leading-5 text-pretty text-muted-foreground">
                  Showing one catalog — other filters pause. Sort still applies.
                </p>
              )}
              {tagsVisible && (
                <FacetBlock label="Tags" count={filterState.tag.length}>
                  <TagFilter
                    tags={tags}
                    query={tagQuery}
                    selected={filterState.tag}
                    disabled={facetsDisabled}
                    onChange={(next) => updateFilter("tag", next.length ? next : undefined)}
                  />
                </FacetBlock>
              )}
              {excludeTagsVisible && (
                <FacetBlock label="Exclude tags" count={filterState.tagExclude.length}>
                  <TagFilter
                    tags={tags}
                    query={tagQuery}
                    selected={filterState.tagExclude}
                    disabled={facetsDisabled}
                    onChange={(next) => updateFilter("tagExclude", next.length ? next : undefined)}
                  />
                </FacetBlock>
              )}
              {tagRankVisible && (
                <FacetBlock label="Tag relevance" count={filterState.tagRank ? 1 : 0}>
                  <FilterOptionGrid
                    options={TAG_RANK_OPTIONS}
                    selected={[filterState.tagRank]}
                    disabled={facetsDisabled}
                    onToggle={(value) => updateFilter("tagRank", value ? value : undefined)}
                  />
                </FacetBlock>
              )}
              {adultVisible && (
                <AdultContentFilter
                  enabled={filterState.isAdult}
                  open={adultOpen}
                  disabled={facetsDisabled}
                  onOpenChange={setAdultOpen}
                  onChange={(enabled) => updateFilter("isAdult", enabled ? "true" : undefined)}
                />
              )}
            </PanelGroup>
          )}
        </>
      )}
    </div>
  );
}

function PanelGroup({
  title,
  count,
  open,
  onToggle,
  children,
}: {
  title: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  "use memo";
  return (
    <section className="border-b border-border-soft/60 last:border-b-0">
      <h3 className="font-mono text-[0.6875rem] uppercase tracking-[0.18em] text-muted-foreground">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex min-h-11 w-full items-center justify-between gap-3 rounded-[2px] text-left focus-ring"
        >
          <span className="flex items-center gap-1.5">
            {title}
            {count > 0 && (
              <span className="rounded-[2px] bg-signal/15 px-1.5 py-0.5 text-[0.6875rem] tabular-nums tracking-[0.08em] text-signal">
                {count}
              </span>
            )}
          </span>
          <ChevronDownIcon
            aria-hidden="true"
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground transition-transform duration-200",
              open && "rotate-180",
            )}
          />
        </button>
      </h3>
      {open && <div className="space-y-4 pb-4">{children}</div>}
    </section>
  );
}

function FacetBlock({
  label,
  count,
  children,
}: {
  label: string;
  count: number;
  children: React.ReactNode;
}) {
  "use memo";
  return (
    <div>
      <p className="mb-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-foreground">
        {label}
        {count > 0 && <span className="ml-1.5 text-signal">{count}</span>}
      </p>
      {children}
    </div>
  );
}
