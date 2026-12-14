"use client";

import { ChevronDownIcon } from "lucide-react";
import { memo, useCallback, useId, useMemo, useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { useFilterActions } from "../../hooks/use-filter-actions";
import { useFilterState } from "../../hooks/use-filter-state";
import {
  DECADE_OPTIONS,
  FILTER_ADULT_GENRES,
  FILTER_COUNTRIES,
  FILTER_FORMATS,
  FILTER_SEASONS,
  FILTER_STATUSES,
  LENGTH_OPTIONS,
  MANGA_FILTER_FORMATS,
  MANGA_LENGTH_OPTIONS,
  POPULARITY_MAX_OPTIONS,
  POPULARITY_OPTIONS,
  SCORE_MAX_OPTIONS,
  SCORE_OPTIONS,
  SOURCE_OPTIONS,
  TAG_RANK_OPTIONS,
  formatFilterValue,
  getYears,
  isMultiFilter,
  sortOptionsForMediaType,
  type FacetFilterKey,
} from "../../lib/filter-constants";
import { MAX_GENRE_FILTERS } from "../../lib/filter-limits";
import { EntityPicker } from "../search/entity-picker";
import { AdultContentFilter } from "./adult-content-filter";
import { FilterOptionGrid } from "./filter-button";
import { FiltersHeader } from "./filters-header";
import { TagFilter } from "./tag-filter";

import type {
  BrowseCollection,
  ExternalLinkSourceOption,
  MediaType,
  TagOption,
} from "@/features/anime/types/anime";

type OptionFilterKey = FacetFilterKey;

type FilterOptionSectionProps = {
  filterKey: OptionFilterKey;
  label: string;
  options: readonly { value: string; label: string }[];
  selected: readonly string[];
  defaultOpen?: boolean | undefined;
  scroll?: boolean | undefined;
  multiple: boolean;
  disabled?: boolean | undefined;
  selectionLimit?: number | undefined;
  updateFilter: (key: OptionFilterKey, value: string | string[] | undefined) => void;
};

const FORMAT_OPTIONS = FILTER_FORMATS.map((value) => ({
  value,
  label: formatFilterValue(value),
}));

const MANGA_FORMAT_OPTIONS = MANGA_FILTER_FORMATS.map((value) => ({
  value,
  label: formatFilterValue(value),
}));

const STATUS_OPTIONS = FILTER_STATUSES.map((value) => ({
  value,
  label: formatFilterValue(value),
}));

const SEASON_OPTIONS = [{ value: "", label: "Any" }, ...FILTER_SEASONS];

const COUNTRY_OPTIONS = [{ value: "", label: "Any" }, ...FILTER_COUNTRIES];

export function FilterSidebar({
  genres,
  tags,
  providers = [],
  mobile = false,
  collection,
  mediaType = "ANIME",
}: {
  genres: readonly string[];
  tags: TagOption[];
  providers?: readonly ExternalLinkSourceOption[] | undefined;
  mobile?: boolean | undefined;
  collection: BrowseCollection;
  mediaType?: MediaType;
}) {
  "use memo";
  const state = useFilterState();
  const actions = useFilterActions();

  return (
    <FilterSidebarContent
      genres={genres}
      tags={tags}
      providers={providers}
      mobile={mobile}
      collection={collection}
      mediaType={mediaType}
      state={state}
      actions={actions}
    />
  );
}

export function FilterSidebarContent({
  genres,
  tags,
  providers = [],
  mobile = false,
  collection,
  mediaType = "ANIME",
  state,
  actions,
}: {
  genres: readonly string[];
  tags: TagOption[];
  providers?: readonly ExternalLinkSourceOption[] | undefined;
  mobile?: boolean | undefined;
  collection: BrowseCollection;
  mediaType?: MediaType;
  state: ReturnType<typeof useFilterState>;
  actions: ReturnType<typeof useFilterActions>;
}) {
  "use memo";
  const { state: filterState, facetCount } = state;
  const { updateFilter, removeFilter, clearAll, isPending } = actions;
  // Studio/character catalogs browse through the entity connection, which
  // cannot combine with the other filters — sort still applies.
  const entityActive = Boolean(filterState.studio || filterState.character);
  const [adultOpen, setAdultOpen] = useState(false);
  const setAdultContent = useCallback(
    (enabled: boolean) => updateFilter("isAdult", enabled ? "true" : undefined),
    [updateFilter],
  );

  // The adult toggle reveals two genres that are hidden by default; the list
  // itself is a constant now, so this is the only filtering here.
  const genreOptions = useMemo(
    () =>
      (filterState.isAdult
        ? genres
        : genres.filter((genre) => !FILTER_ADULT_GENRES.some((adultGenre) => adultGenre === genre))
      ).map((value) => ({ value, label: value })),
    [genres, filterState.isAdult],
  );
  const years = useMemo(
    () => [
      { value: "", label: "Any" },
      ...getYears().map((value) => ({ value: String(value), label: String(value) })),
    ],
    [],
  );

  const formatOptions = mediaType === "MANGA" ? MANGA_FORMAT_OPTIONS : FORMAT_OPTIONS;
  const sections: Array<{
    key: OptionFilterKey;
    label: string;
    options: readonly { value: string; label: string }[];
    selected: readonly string[];
    defaultOpen?: boolean | undefined;
    scroll?: boolean | undefined;
    selectionLimit?: number | undefined;
  }> = [
    {
      key: "sort",
      label: "Sort",
      options: sortOptionsForMediaType(mediaType),
      selected: [filterState.sort],
      defaultOpen: Boolean(filterState.sort),
    },
    {
      key: "genre",
      label: "Genre",
      options: genreOptions,
      selected: filterState.genre,
      defaultOpen: true,
      scroll: true,
      selectionLimit: MAX_GENRE_FILTERS,
    },
    {
      key: "genreExclude",
      label: "Exclude genre",
      options: genreOptions,
      selected: filterState.genreExclude,
      defaultOpen: filterState.genreExclude.length > 0,
      scroll: true,
      selectionLimit: MAX_GENRE_FILTERS,
    },
    {
      key: "format",
      label: "Format",
      options: formatOptions,
      selected: filterState.format,
    },
    ...(collection !== "upcoming"
      ? [
          {
            key: "status" as const,
            label: "Status",
            options: STATUS_OPTIONS,
            selected: filterState.status,
          },
        ]
      : []),
    ...(mediaType === "ANIME"
      ? [
          {
            key: "season" as const,
            label: "Season",
            options: SEASON_OPTIONS,
            selected: [filterState.season],
            defaultOpen: Boolean(filterState.season),
          },
        ]
      : []),
    {
      key: "year",
      label: "Year",
      options: years,
      selected: [filterState.year],
      defaultOpen: Boolean(filterState.year),
      scroll: true,
    },
    {
      key: "country",
      label: "Origin",
      options: COUNTRY_OPTIONS,
      selected: [filterState.country],
    },
    {
      key: "score",
      label: "Score",
      options: SCORE_OPTIONS,
      selected: [filterState.score],
      defaultOpen: Boolean(filterState.score),
    },
    {
      key: "popularity",
      label: "Popularity",
      options: POPULARITY_OPTIONS,
      selected: [filterState.popularity],
      defaultOpen: Boolean(filterState.popularity),
    },
    {
      key: "scoreMax",
      label: "Max score",
      options: SCORE_MAX_OPTIONS,
      selected: [filterState.scoreMax],
      defaultOpen: Boolean(filterState.scoreMax),
    },
    {
      key: "popularityMax",
      label: "Max popularity",
      options: POPULARITY_MAX_OPTIONS,
      selected: [filterState.popularityMax],
      defaultOpen: Boolean(filterState.popularityMax),
    },
    {
      key: "length",
      label: mediaType === "MANGA" ? "Length (chapters)" : "Length",
      options: mediaType === "MANGA" ? MANGA_LENGTH_OPTIONS : LENGTH_OPTIONS,
      selected: [filterState.length],
      defaultOpen: Boolean(filterState.length),
    },
    {
      key: "source",
      label: "Source",
      options: SOURCE_OPTIONS,
      selected: filterState.source,
      defaultOpen: filterState.source.length > 0,
      scroll: true,
    },
    ...(providers.length > 0
      ? [
          {
            key: "provider" as const,
            label: "Licensed by",
            options: [
              { value: "", label: "Any" },
              ...providers.map((provider) => ({
                value: String(provider.id),
                label: provider.site,
              })),
            ],
            selected: [filterState.provider],
            defaultOpen: Boolean(filterState.provider),
            scroll: true,
          },
        ]
      : []),
    {
      key: "decade",
      label: "Decade",
      options: DECADE_OPTIONS,
      selected: [filterState.decade],
      defaultOpen: Boolean(filterState.decade),
    },
  ];

  return (
    <aside
      className={cn(
        mobile ? "flex w-full" : "hidden w-full md:flex",
        "flex-col transition-opacity duration-200 data-[pending]:opacity-50",
      )}
      data-pending={isPending ? "" : undefined}
    >
      <FiltersHeader facetCount={facetCount} onClear={clearAll} mobile={mobile} />

      <div className="flex flex-col">
        {sections.map((section) => (
          <FilterOptionSection
            key={section.key}
            filterKey={section.key}
            label={section.label}
            options={section.options}
            selected={section.selected}
            defaultOpen={section.defaultOpen}
            scroll={section.scroll}
            multiple={isMultiFilter(section.key)}
            disabled={isPending || (entityActive && section.key !== "sort")}
            selectionLimit={section.selectionLimit}
            updateFilter={updateFilter}
          />
        ))}
        <FilterSection
          id="studio"
          label="Studio"
          count={filterState.studio ? 1 : 0}
          defaultOpen={Boolean(filterState.studio)}
        >
          <EntityPicker
            kind="studio"
            label="Studio"
            selectedId={filterState.studio}
            disabled={isPending}
            onClear={() => removeFilter("studio")}
          />
        </FilterSection>
        <FilterSection
          id="character"
          label="Character"
          count={filterState.character ? 1 : 0}
          defaultOpen={Boolean(filterState.character)}
        >
          <EntityPicker
            kind="character"
            label="Character"
            selectedId={filterState.character}
            disabled={isPending}
            onClear={() => removeFilter("character")}
          />
        </FilterSection>
        {entityActive && (
          <p className="px-1 pt-2 font-mono text-[0.6875rem] leading-5 text-muted-foreground">
            Showing one catalog — other filters pause, sort still applies.
          </p>
        )}
        {tags.length > 0 && (
          <FilterSection
            id="tag"
            label="Tags"
            count={filterState.tag.length + filterState.tagExclude.length}
          >
            <TagFilter
              tags={tags}
              selected={filterState.tag}
              disabled={isPending || entityActive}
              onChange={(next) => updateFilter("tag", next.length ? next : undefined)}
            />
            <p className="mb-1.5 mt-4 font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground">
              Exclude tags
            </p>
            <TagFilter
              tags={tags}
              selected={filterState.tagExclude}
              disabled={isPending || entityActive}
              onChange={(next) => updateFilter("tagExclude", next.length ? next : undefined)}
            />
            {filterState.tag.length > 0 && (
              <div className="mt-3">
                <p className="mb-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground">
                  Tag relevance
                </p>
                <FilterOptionGrid
                  options={TAG_RANK_OPTIONS}
                  selected={[filterState.tagRank]}
                  disabled={isPending || entityActive}
                  onToggle={(value) => updateFilter("tagRank", value ? value : undefined)}
                />
              </div>
            )}
          </FilterSection>
        )}
        <AdultContentFilter
          enabled={filterState.isAdult}
          open={adultOpen}
          disabled={isPending || entityActive}
          onOpenChange={setAdultOpen}
          onChange={setAdultContent}
        />
      </div>

      {mobile && facetCount > 0 && (
        <p className="mt-4 font-mono text-[0.8125rem] uppercase tracking-[0.1em] text-muted-foreground">
          {facetCount} active {facetCount === 1 ? "filter" : "filters"}
        </p>
      )}
    </aside>
  );
}

const FilterOptionSection = memo(function FilterOptionSection({
  filterKey,
  label,
  options,
  selected,
  defaultOpen = false,
  scroll = false,
  multiple,
  disabled = false,
  selectionLimit,
  updateFilter,
}: FilterOptionSectionProps) {
  const count = multiple ? selected.length : Number(Boolean(selected[0]));
  const onToggle = useCallback(
    (value: string) => {
      if (disabled) return;
      if (!multiple) {
        updateFilter(filterKey, value || undefined);
        return;
      }
      const next = selected.includes(value)
        ? selected.filter((item) => item !== value)
        : [...selected, value];
      updateFilter(filterKey, next.length ? next : undefined);
    },
    [disabled, filterKey, multiple, selected, updateFilter],
  );

  return (
    <FilterSection id={filterKey} label={label} defaultOpen={defaultOpen} count={count}>
      <FilterOptionGrid
        options={options}
        selected={selected}
        onToggle={onToggle}
        scroll={scroll}
        disabled={disabled}
        selectionLimit={selectionLimit}
      />
    </FilterSection>
  );
}, areFilterOptionsEqual);

function areFilterOptionsEqual(previous: FilterOptionSectionProps, next: FilterOptionSectionProps) {
  return (
    previous.filterKey === next.filterKey &&
    previous.label === next.label &&
    previous.defaultOpen === next.defaultOpen &&
    previous.scroll === next.scroll &&
    previous.multiple === next.multiple &&
    previous.disabled === next.disabled &&
    previous.selectionLimit === next.selectionLimit &&
    previous.updateFilter === next.updateFilter &&
    sameOptions(previous.options, next.options) &&
    sameValues(previous.selected, next.selected)
  );
}

function sameOptions(
  previous: readonly { value: string; label: string }[],
  next: readonly { value: string; label: string }[],
) {
  return (
    previous.length === next.length &&
    previous.every(
      (option, index) => option.value === next[index]?.value && option.label === next[index]?.label,
    )
  );
}

function sameValues(previous: readonly string[], next: readonly string[]) {
  return previous.length === next.length && previous.every((value, index) => value === next[index]);
}

function FilterSection({
  id,
  label,
  children,
  defaultOpen = false,
  count,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
  defaultOpen?: boolean | undefined;
  count?: number | undefined;
}) {
  "use memo";
  const [toggled, setToggled] = useState<boolean | null>(null);
  // The desktop sidebar stays in the DOM behind `hidden md:flex` while the
  // mobile drawer renders a second copy, so a constant id appeared twice and
  // aria-controls resolved to whichever copy came first.
  const uid = useId();
  const open = toggled ?? ((count ?? 0) > 0 ? true : defaultOpen);
  const contentId = `filter-${id}-${uid}`;

  return (
    <section className="border-b border-border-soft py-2.5">
      <button
        type="button"
        aria-expanded={open}
        // The panel only exists while open, so a reference to it when collapsed
        // points at nothing.
        aria-controls={open ? contentId : undefined}
        onClick={() => setToggled(!open)}
        className="flex min-h-11 w-full items-center gap-2 text-left focus-ring"
      >
        <ChevronDownIcon
          className={cn(
            "size-3 text-muted-foreground transition-transform duration-200",
            open && "rotate-180",
          )}
        />
        <span className="font-mono text-[0.8125rem] uppercase tracking-[0.14em] text-foreground">
          {label}
        </span>
        {count !== undefined && count > 0 && (
          <span className="ml-auto font-mono text-[0.75rem] text-signal">{count}</span>
        )}
      </button>
      {open && (
        <div id={contentId} className="pt-2">
          {children}
        </div>
      )}
    </section>
  );
}

export function FilterSidebarSkeleton() {
  return (
    <aside className="hidden w-full flex-col gap-2 md:flex">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="border-b border-border-soft py-3">
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </aside>
  );
}
