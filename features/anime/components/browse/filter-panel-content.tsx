"use client";

import { ChevronDownIcon, SearchIcon, XIcon } from "lucide-react";
import { useCallback, useDeferredValue, useMemo, useState } from "react";

import { cn } from "@/lib/utils";

import { TAG_RANK_OPTIONS, isMultiFilter } from "../../lib/filter-constants";
import {
  buildFilterSections,
  prepareFilterSections,
  type FilterSectionDef,
} from "../../lib/filter-sections";
import { GENRES } from "../../lib/genres";
import { EntityPicker } from "../search/entity-picker";
import { AdultContentFilter } from "./adult-content-filter";
import { FilterChip, FilterOptionGrid } from "./filter-button";
import { TagFilter } from "./tag-filter";

import type { FilterActions } from "../../hooks/use-filter-actions";
import type { FilterStateResult } from "../../hooks/use-filter-state";
import type {
  BrowseCollection,
  ExternalLinkSourceOption,
  MediaType,
  TagOption,
} from "@/features/anime/types/anime";

const NO_PROVIDERS: readonly ExternalLinkSourceOption[] = [];

export function FilterPanelContent({
  tags,
  providers = NO_PROVIDERS,
  vocabularyLoading = false,
  collection,
  mediaType = "ANIME",
  state,
  actions,
}: {
  tags: TagOption[];
  providers?: readonly ExternalLinkSourceOption[];
  vocabularyLoading?: boolean;
  collection: BrowseCollection;
  mediaType?: MediaType;
  state: FilterStateResult;
  actions: FilterActions;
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
  const summaryFilters = useMemo(
    () =>
      state.activeFilters.map((item) =>
        item.key === "provider" && providerLabel ? { ...item, label: providerLabel } : item,
      ),
    [providerLabel, state.activeFilters],
  );

  const { essentials, refine } = useMemo(
    () =>
      buildFilterSections({
        genres: GENRES,
        providers,
        collection,
        mediaType,
        filterState,
      }),
    [collection, filterState, mediaType, providers],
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
    vocabularyLoading ||
    (tags.length > 0 &&
      (!normalizedQuery ||
        matchesQuery("Tags") ||
        matchesQuery("Exclude tags") ||
        matchingTags.length > 0));
  const excludeTagsVisible =
    !vocabularyLoading &&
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

  const toggleGroup = useCallback(
    (title: string, count: number) => {
      if (normalizedQuery) return;
      setOpenGroups((previous) => ({
        ...previous,
        [title]: !(previous[title] ?? (title === "Essentials" || count > 0)),
      }));
    },
    [normalizedQuery],
  );

  const clearStudio = useCallback(() => removeFilter("studio"), [removeFilter]);
  const clearCharacter = useCallback(() => removeFilter("character"), [removeFilter]);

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
              <SelectedFilterChip
                key={`${item.key}-${item.value ?? index}`}
                item={item}
                disabled={isPending}
                removeFilter={removeFilter}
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
              onToggle={toggleGroup}
            >
              {preparedEssentials.map((section) => (
                <OptionFacet
                  key={section.key}
                  section={section}
                  disabled={facetsDisabled}
                  updateFilter={updateFilter}
                />
              ))}
            </PanelGroup>
          )}
          {preparedRefine.length > 0 && (
            <PanelGroup
              title="Refine"
              count={refineCount}
              open={isGroupOpen("Refine", refineCount)}
              onToggle={toggleGroup}
            >
              {preparedRefine.map((section) => (
                <OptionFacet
                  key={section.key}
                  section={section}
                  disabled={facetsDisabled}
                  updateFilter={updateFilter}
                />
              ))}
            </PanelGroup>
          )}
          {catalogVisible && (
            <PanelGroup
              title="Catalog & tags"
              count={catalogCount}
              open={isGroupOpen("Catalog & tags", catalogCount)}
              onToggle={toggleGroup}
            >
              {studioVisible && (
                <FacetBlock label="Studio" count={filterState.studio ? 1 : 0}>
                  <EntityPicker
                    kind="studio"
                    label="Studio"
                    selectedId={filterState.studio}
                    disabled={isPending}
                    onClear={clearStudio}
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
                    onClear={clearCharacter}
                  />
                </FacetBlock>
              )}
              {entityActive && (studioVisible || characterVisible) && (
                <p className="text-xs leading-5 text-pretty text-muted-foreground">
                  Showing one catalog — other filters pause. Sort still applies.
                </p>
              )}
              {vocabularyLoading && (
                <FacetBlock label="Tags" count={0}>
                  <div aria-hidden="true" className="space-y-1.5">
                    {Array.from({ length: 3 }, (_, index) => (
                      <div key={index} className="shimmer h-8 w-full rounded-[2px]" />
                    ))}
                  </div>
                </FacetBlock>
              )}
              {!vocabularyLoading && tagsVisible && (
                <TagFacet
                  filterKey="tag"
                  label="Tags"
                  tags={tags}
                  query={tagQuery}
                  selected={filterState.tag}
                  disabled={facetsDisabled}
                  updateFilter={updateFilter}
                />
              )}
              {excludeTagsVisible && (
                <TagFacet
                  filterKey="tagExclude"
                  label="Exclude tags"
                  tags={tags}
                  query={tagQuery}
                  selected={filterState.tagExclude}
                  disabled={facetsDisabled}
                  updateFilter={updateFilter}
                />
              )}
              {tagRankVisible && (
                <TagRankFacet
                  selected={filterState.tagRank}
                  disabled={facetsDisabled}
                  updateFilter={updateFilter}
                />
              )}
              {adultVisible && (
                <AdultFacet
                  enabled={filterState.isAdult}
                  open={adultOpen}
                  disabled={facetsDisabled}
                  onOpenChange={setAdultOpen}
                  updateFilter={updateFilter}
                />
              )}
            </PanelGroup>
          )}
        </>
      )}
    </div>
  );
}

function SelectedFilterChip({
  item,
  disabled,
  removeFilter,
}: {
  item: FilterStateResult["activeFilters"][number];
  disabled: boolean;
  removeFilter: FilterActions["removeFilter"];
}) {
  "use memo";
  const onRemove = useCallback(
    () => removeFilter(item.key, item.value),
    [item.key, item.value, removeFilter],
  );
  return <FilterChip label={item.label} disabled={disabled} onRemove={onRemove} />;
}

function OptionFacet({
  section,
  disabled,
  updateFilter,
}: {
  section: FilterSectionDef;
  disabled: boolean;
  updateFilter: FilterActions["updateFilter"];
}) {
  "use memo";
  const toggle = useCallback(
    (value: string) => {
      if (disabled) return;
      if (!isMultiFilter(section.key)) {
        updateFilter(section.key, value || undefined);
        return;
      }
      const next = section.selected.includes(value)
        ? section.selected.filter((item) => item !== value)
        : [...section.selected, value];
      updateFilter(section.key, next.length ? next : undefined);
    },
    [disabled, section.key, section.selected, updateFilter],
  );
  const count = isMultiFilter(section.key)
    ? section.selected.length
    : Number(Boolean(section.selected[0]));
  return (
    <FacetBlock label={section.label} count={count}>
      <FilterOptionGrid
        options={section.options}
        selected={section.selected}
        onToggle={toggle}
        scroll={section.scroll}
        disabled={disabled}
        {...(section.selectionLimit !== undefined
          ? { selectionLimit: section.selectionLimit }
          : {})}
      />
    </FacetBlock>
  );
}

function TagFacet({
  filterKey,
  label,
  tags,
  query,
  selected,
  disabled,
  updateFilter,
}: {
  filterKey: "tag" | "tagExclude";
  label: string;
  tags: TagOption[];
  query: string;
  selected: readonly string[];
  disabled: boolean;
  updateFilter: FilterActions["updateFilter"];
}) {
  "use memo";
  const onChange = useCallback(
    (next: string[]) => updateFilter(filterKey, next.length ? next : undefined),
    [filterKey, updateFilter],
  );
  return (
    <FacetBlock label={label} count={selected.length}>
      <TagFilter
        tags={tags}
        query={query}
        selected={selected}
        disabled={disabled}
        onChange={onChange}
      />
    </FacetBlock>
  );
}

function TagRankFacet({
  selected,
  disabled,
  updateFilter,
}: {
  selected: string;
  disabled: boolean;
  updateFilter: FilterActions["updateFilter"];
}) {
  "use memo";
  const onToggle = useCallback(
    (value: string) => updateFilter("tagRank", value ? value : undefined),
    [updateFilter],
  );
  return (
    <FacetBlock label="Tag relevance" count={selected ? 1 : 0}>
      <FilterOptionGrid
        options={TAG_RANK_OPTIONS}
        selected={[selected]}
        disabled={disabled}
        onToggle={onToggle}
      />
    </FacetBlock>
  );
}

function AdultFacet({
  enabled,
  open,
  disabled,
  onOpenChange,
  updateFilter,
}: {
  enabled: boolean;
  open: boolean;
  disabled: boolean;
  onOpenChange: (open: boolean) => void;
  updateFilter: FilterActions["updateFilter"];
}) {
  "use memo";
  const onChange = useCallback(
    (next: boolean) => updateFilter("isAdult", next ? "true" : undefined),
    [updateFilter],
  );
  return (
    <AdultContentFilter
      enabled={enabled}
      open={open}
      disabled={disabled}
      onOpenChange={onOpenChange}
      onChange={onChange}
    />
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
  onToggle: (title: string, count: number) => void;
  children: React.ReactNode;
}) {
  "use memo";
  return (
    <section className="border-b border-border-soft/60 last:border-b-0">
      <h3 className="font-mono text-[0.6875rem] uppercase tracking-[0.18em] text-muted-foreground">
        <button
          type="button"
          onClick={() => onToggle(title, count)}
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
