"use client";

import { SlidersHorizontalIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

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
} from "../../lib/filter-constants";
import { MAX_GENRE_FILTERS } from "../../lib/filter-limits";
import { EntityPicker } from "../search/entity-picker";
import { AdultContentFilter } from "./adult-content-filter";
import { FilterOptionGrid } from "./filter-button";
import { TagFilter } from "./tag-filter";

import type { FacetFilterKey } from "../../lib/filter-constants";
import type {
  BrowseCollection,
  ExternalLinkSourceOption,
  MediaType,
  TagOption,
} from "@/features/anime/types/anime";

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

type SectionDef = {
  key: FacetFilterKey;
  label: string;
  options: readonly { value: string; label: string }[];
  selected: readonly string[];
  scroll?: boolean;
  selectionLimit?: number;
};

/**
 * The one filter surface for collections, desktop and mobile alike: a
 * right-side panel with flat grouped facets (no accordions), live URL
 * updates behind it, and a sticky footer commit. Replaces the old
 * sidebar + mobile drawer pair.
 */
export function FilterPanel({
  genres,
  tags,
  providers = [],
  collection,
  mediaType = "ANIME",
}: {
  genres: readonly string[];
  tags: TagOption[];
  providers?: readonly ExternalLinkSourceOption[];
  collection: BrowseCollection;
  mediaType?: MediaType;
}) {
  "use memo";
  const [open, setOpen] = useState(false);
  const state = useFilterState();
  const actions = useFilterActions();
  const { facetCount } = state;
  const { clearAll } = actions;

  // Picking a studio or character switches the whole result set to a catalog;
  // close the panel so the updated results are visible immediately. Clearing
  // an entity keeps the panel open for a quick re-pick.
  const entityKey = `${state.state.studio}:${state.state.character}`;
  const previousEntityKey = useRef(entityKey);
  useEffect(() => {
    const changed = entityKey !== previousEntityKey.current;
    previousEntityKey.current = entityKey;
    if (changed && open && (state.state.studio || state.state.character)) setOpen(false);
  }, [entityKey, open, state.state.studio, state.state.character]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="outline"
            className="min-h-11 shrink-0 rounded-[2px] border-border-soft font-mono text-[0.75rem] uppercase tracking-[0.14em]"
          />
        }
      >
        <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
        Filters
        {facetCount > 0 && (
          <span className="font-mono text-[0.75rem] text-signal">{facetCount}</span>
        )}
      </SheetTrigger>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="open:flex h-dvh w-full! max-w-none! flex-col overflow-hidden overscroll-contain bg-background sm:w-[min(26rem,100vw)]! md:w-[min(26rem,100vw)]!"
      >
        <SheetHeader className="shrink-0 flex-row items-center justify-between gap-2 text-left">
          <SheetTitle className="font-serif text-xl font-normal">Filters</SheetTitle>
          <div className="flex items-center gap-1">
            {facetCount > 0 && (
              <button
                type="button"
                onClick={clearAll}
                className="inline-flex min-h-11 items-center rounded-[2px] px-2 font-mono text-[0.75rem] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground focus-ring"
              >
                Reset all
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close filters"
              className="flex size-11 items-center justify-center rounded-[2px] text-muted-foreground transition-colors hover:bg-surface-1 hover:text-foreground focus-ring"
            >
              <XIcon className="size-4" aria-hidden="true" />
            </button>
          </div>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-2 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-signal/60">
          <FilterPanelContent
            genres={genres}
            tags={tags}
            providers={providers}
            collection={collection}
            mediaType={mediaType}
            state={state}
            actions={actions}
          />
        </div>
        <SheetFooter className="flex shrink-0 flex-row items-center gap-3 bg-surface-1/50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
          <span
            className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
            aria-live="polite"
          >
            {facetCount} active
          </span>
          <Button
            type="button"
            onClick={() => setOpen(false)}
            className="min-h-11 flex-1 rounded-[2px] font-mono text-[0.8125rem] uppercase tracking-[0.14em]"
          >
            Show results
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

export function FilterPanelFallback() {
  return (
    <div
      className="min-h-11 w-28 shrink-0 border border-border-soft bg-surface-1/40"
      aria-hidden="true"
    />
  );
}

function PanelGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="py-4 last:pb-0">
      <h3 className="mb-3 font-mono text-[0.6875rem] uppercase tracking-[0.18em] text-muted-foreground">
        {title}
      </h3>
      <div className="space-y-4">{children}</div>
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

export function FilterPanelContent({
  genres,
  tags,
  providers = [],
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
  const { updateFilter, removeFilter, isPending } = actions;
  const entityActive = Boolean(filterState.studio || filterState.character);
  const [adultOpen, setAdultOpen] = useState(true);
  const facetsDisabled = isPending || entityActive;

  const genreOptions = (
    filterState.isAdult
      ? genres
      : genres.filter((genre) => !FILTER_ADULT_GENRES.some((adultGenre) => adultGenre === genre))
  ).map((value) => ({ value, label: value }));
  const years = [
    { value: "", label: "Any" },
    ...getYears().map((value) => ({ value: String(value), label: String(value) })),
  ];
  const formatOptions = mediaType === "MANGA" ? MANGA_FORMAT_OPTIONS : FORMAT_OPTIONS;

  const essentials: SectionDef[] = [
    {
      key: "genre",
      label: "Genre",
      options: genreOptions,
      selected: filterState.genre,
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
  ];

  const refine: SectionDef[] = [
    ...(mediaType === "ANIME"
      ? [
          {
            key: "season" as const,
            label: "Season",
            options: SEASON_OPTIONS,
            selected: [filterState.season],
          },
        ]
      : []),
    { key: "year", label: "Year", options: years, selected: [filterState.year], scroll: true },
    { key: "decade", label: "Decade", options: DECADE_OPTIONS, selected: [filterState.decade] },
    { key: "country", label: "Origin", options: COUNTRY_OPTIONS, selected: [filterState.country] },
    {
      key: "score",
      label: "Score at least",
      options: SCORE_OPTIONS,
      selected: [filterState.score],
    },
    {
      key: "scoreMax",
      label: "Score at most",
      options: SCORE_MAX_OPTIONS,
      selected: [filterState.scoreMax],
    },
    {
      key: "popularity",
      label: "Popularity at least",
      options: POPULARITY_OPTIONS,
      selected: [filterState.popularity],
    },
    {
      key: "popularityMax",
      label: "Popularity at most",
      options: POPULARITY_MAX_OPTIONS,
      selected: [filterState.popularityMax],
    },
    {
      key: "length",
      label: mediaType === "MANGA" ? "Length (chapters)" : "Length",
      options: mediaType === "MANGA" ? MANGA_LENGTH_OPTIONS : LENGTH_OPTIONS,
      selected: [filterState.length],
    },
    {
      key: "source",
      label: "Source",
      options: SOURCE_OPTIONS,
      selected: filterState.source,
      scroll: true,
    },
    {
      key: "formatExclude",
      label: "Exclude format",
      options: formatOptions,
      selected: filterState.formatExclude,
    },
    ...(collection !== "upcoming"
      ? [
          {
            key: "statusExclude" as const,
            label: "Exclude status",
            options: STATUS_OPTIONS,
            selected: filterState.statusExclude,
          },
        ]
      : []),
    {
      key: "genreExclude",
      label: "Exclude genre",
      options: genreOptions,
      selected: filterState.genreExclude,
      scroll: true,
      selectionLimit: MAX_GENRE_FILTERS,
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
            scroll: true,
          },
        ]
      : []),
  ];

  const countOf = (section: SectionDef) =>
    isMultiFilter(section.key) ? section.selected.length : Number(Boolean(section.selected[0]));

  const toggleFor = (section: SectionDef) => (value: string) => {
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

  const renderFacet = (section: SectionDef) => (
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
    <div>
      <PanelGroup title="Essentials">{essentials.map(renderFacet)}</PanelGroup>
      <PanelGroup title="Refine">{refine.map(renderFacet)}</PanelGroup>
      <PanelGroup title="Catalog & tags">
        <FacetBlock label="Studio" count={filterState.studio ? 1 : 0}>
          <EntityPicker
            kind="studio"
            label="Studio"
            selectedId={filterState.studio}
            disabled={isPending}
            onClear={() => removeFilter("studio")}
          />
        </FacetBlock>
        <FacetBlock label="Character" count={filterState.character ? 1 : 0}>
          <EntityPicker
            kind="character"
            label="Character"
            selectedId={filterState.character}
            disabled={isPending}
            onClear={() => removeFilter("character")}
          />
        </FacetBlock>
        {entityActive && (
          <p className="font-mono text-[0.6875rem] leading-5 text-muted-foreground">
            Showing one catalog — other filters pause. Sort still applies.
          </p>
        )}
        {tags.length > 0 && (
          <>
            <FacetBlock label="Tags" count={filterState.tag.length + filterState.tagExclude.length}>
              <TagFilter
                tags={tags}
                selected={filterState.tag}
                disabled={facetsDisabled}
                onChange={(next) => updateFilter("tag", next.length ? next : undefined)}
              />
            </FacetBlock>
            <FacetBlock label="Exclude tags" count={filterState.tagExclude.length}>
              <TagFilter
                tags={tags}
                selected={filterState.tagExclude}
                disabled={facetsDisabled}
                onChange={(next) => updateFilter("tagExclude", next.length ? next : undefined)}
              />
            </FacetBlock>
            {filterState.tag.length > 0 && (
              <FacetBlock label="Tag relevance" count={filterState.tagRank ? 1 : 0}>
                <FilterOptionGrid
                  options={TAG_RANK_OPTIONS}
                  selected={[filterState.tagRank]}
                  disabled={facetsDisabled}
                  onToggle={(value) => updateFilter("tagRank", value ? value : undefined)}
                />
              </FacetBlock>
            )}
          </>
        )}
        <AdultContentFilter
          enabled={filterState.isAdult}
          open={adultOpen}
          disabled={facetsDisabled}
          onOpenChange={setAdultOpen}
          onChange={(enabled) => updateFilter("isAdult", enabled ? "true" : undefined)}
        />
      </PanelGroup>
    </div>
  );
}
