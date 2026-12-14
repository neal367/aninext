import {
  FILTER_DECADES,
  FILTER_LENGTHS,
  FILTER_SORTS,
  FILTER_SOURCES,
  MANGA_FILTER_LENGTHS,
  MULTI_FILTER_KEYS,
  readFilters,
  type SearchParamSource,
} from "./filter-core";
import { formatFilterValue } from "./labels";

import type { AnimeFilters } from "../types/anime";

const compactNumber = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const SOURCE_LABEL = new Map<string, string>(
  FILTER_SOURCES.map(({ value, label }) => [value, label]),
);
const LENGTH_LABEL = new Map<string, string>(
  FILTER_LENGTHS.map(({ value, label }) => [value, label]),
);

/**
 * The UI view of a filter set.
 *
 * Validation and value vocabulary live in `filter-core`; this module owns how
 * the sidebar presents filters — which controls are multi-select, how they are
 * labelled and ordered, and how selection becomes a URL. `getFilterState` is a
 * thin adapter over `readFilters`, not a second parser.
 */

export {
  FILTER_ADULT_GENRES,
  FILTER_COUNTRIES,
  FILTER_DECADES,
  FILTER_FORMATS,
  FILTER_LENGTHS,
  FILTER_SEASONS,
  FILTER_SORTS,
  FILTER_SOURCES,
  FILTER_STATUSES,
  MANGA_FILTER_FORMATS,
  MANGA_FILTER_LENGTHS,
  MULTI_FILTER_KEYS,
  formatsForMediaType,
  isValidFilterYear,
} from "./filter-core";

export type FilterKey =
  | "search"
  | "genre"
  | "tag"
  | "genreExclude"
  | "tagExclude"
  | "format"
  | "status"
  | "season"
  | "year"
  | "country"
  | "sort"
  | "score"
  | "popularity"
  | "scoreMax"
  | "popularityMax"
  | "length"
  | "source"
  | "tagRank"
  | "provider"
  | "studio"
  | "character"
  | "decade"
  | "isAdult";

/** Form-shaped filters: every control is controlled, so empty is "" not undefined. */
export type FilterState = {
  genre: string[];
  tag: string[];
  genreExclude: string[];
  tagExclude: string[];
  format: string[];
  status: string[];
  season: string;
  year: string;
  country: string;
  sort: string;
  score: string;
  popularity: string;
  scoreMax: string;
  popularityMax: string;
  length: string;
  source: string[];
  tagRank: string;
  provider: string;
  studio: string;
  character: string;
  decade: string;
  search: string;
  isAdult: boolean;
};

export type FacetFilterKey = Exclude<FilterKey, "search" | "isAdult">;

/** Whatever `useSearchParams()` hands the sidebar. */
export type SearchParamReader = SearchParamSource;

export function isMultiFilter(key: FacetFilterKey): boolean {
  return MULTI_FILTER_KEYS.includes(key as (typeof MULTI_FILTER_KEYS)[number]);
}

export const FILTER_TYPE_LABELS: Record<FilterKey, string> = {
  search: "Search",
  genre: "Genre",
  tag: "Tag",
  genreExclude: "Exclude genre",
  tagExclude: "Exclude tag",
  format: "Format",
  status: "Status",
  season: "Season",
  year: "Year",
  country: "Country",
  sort: "Sort",
  score: "Score",
  popularity: "Popularity",
  scoreMax: "Max score",
  popularityMax: "Max popularity",
  length: "Length",
  source: "Source",
  tagRank: "Tag relevance",
  provider: "Licensed by",
  studio: "Studio",
  character: "Character",
  decade: "Decade",
  isAdult: "Content",
};

export const FILTER_ORDER: FilterKey[] = [
  "search",
  "genre",
  "genreExclude",
  "tag",
  "tagExclude",
  "format",
  "status",
  "season",
  "year",
  "country",
  "sort",
  "score",
  "popularity",
  "scoreMax",
  "popularityMax",
  "length",
  "source",
  "tagRank",
  "provider",
  "studio",
  "character",
  "decade",
  "isAdult",
];

export const SORT_FILTER_OPTIONS = [
  { value: "", label: "Collection default" },
  ...FILTER_SORTS.map(({ value, label }) => ({ value, label })),
];

/** Sorts offered for one media type; chapter/volume sorts are manga-only. */
export function sortOptionsForMediaType(mediaType: "ANIME" | "MANGA") {
  return [
    { value: "", label: "Collection default" },
    ...FILTER_SORTS.filter((sort) => !sort.media || sort.media === mediaType).map(
      ({ value, label }) => ({ value, label }),
    ),
  ];
}

export const SCORE_OPTIONS = [
  { value: "", label: "Any" },
  ...[60, 70, 80, 90].map((value) => ({ value: String(value), label: `${value}+` })),
];

export const POPULARITY_OPTIONS = [
  { value: "", label: "Any" },
  ...[1_000, 10_000, 50_000, 100_000].map((value) => ({
    value: String(value),
    label: `${compactNumber.format(value)}+`,
  })),
];

export const SCORE_MAX_OPTIONS = [
  { value: "", label: "Any" },
  ...[60, 70, 80, 90].map((value) => ({ value: String(value), label: `≤${value}` })),
];

export const POPULARITY_MAX_OPTIONS = [
  { value: "", label: "Any" },
  ...[1_000, 10_000, 50_000, 100_000].map((value) => ({
    value: String(value),
    label: `≤${compactNumber.format(value)}`,
  })),
];

export const TAG_RANK_OPTIONS = [
  { value: "", label: "Any" },
  ...[50, 70, 90].map((value) => ({ value: String(value), label: `${value}+` })),
];

export const LENGTH_OPTIONS = [
  { value: "", label: "Any" },
  ...FILTER_LENGTHS.map(({ value, label }) => ({ value, label })),
];

export const MANGA_LENGTH_OPTIONS = [
  { value: "", label: "Any" },
  ...MANGA_FILTER_LENGTHS.map(({ value, label }) => ({ value, label })),
];

/** Multi-select source options (no "Any" row: empty selection means any). */
export const SOURCE_OPTIONS = FILTER_SOURCES.map(({ value, label }) => ({ value, label }));

export const DECADE_OPTIONS = [
  { value: "", label: "Any" },
  ...FILTER_DECADES.map((value) => ({ value: String(value), label: `${value}s` })),
];

/**
 * Client-side door: `useSearchParams()` projected into the form view-model.
 *
 * Uniqueness and validation belong to `readFilters`; this only adapts its
 * `undefined`-based `AnimeFilters` to the empty-string defaults the inputs need.
 */
export function getFilterState(searchParams: SearchParamReader): FilterState {
  return filterStateFromFilters(readFilters(searchParams));
}

/** The parsed route filters as the form view-model. */
export function filterStateFromFilters(filters: AnimeFilters): FilterState {
  return {
    genre: filters.genre ?? [],
    tag: filters.tag ?? [],
    genreExclude: filters.genreExclude ?? [],
    tagExclude: filters.tagExclude ?? [],
    format: filters.format ?? [],
    status: filters.status ?? [],
    season: filters.season ?? "",
    year: filters.year === undefined ? "" : String(filters.year),
    country: filters.country ?? "",
    sort: filters.sort ?? "",
    score: filters.score === undefined ? "" : String(filters.score),
    popularity: filters.popularity === undefined ? "" : String(filters.popularity),
    scoreMax: filters.scoreMax === undefined ? "" : String(filters.scoreMax),
    popularityMax: filters.popularityMax === undefined ? "" : String(filters.popularityMax),
    length: filters.length ?? "",
    source: filters.sources ?? [],
    tagRank: filters.tagRank === undefined ? "" : String(filters.tagRank),
    provider: filters.provider === undefined ? "" : String(filters.provider),
    studio: filters.studioId === undefined ? "" : String(filters.studioId),
    character: filters.characterId === undefined ? "" : String(filters.characterId),
    decade: filters.decade === undefined ? "" : String(filters.decade),
    search: filters.search ?? "",
    isAdult: filters.isAdult === true,
  };
}

export interface ActiveFilter {
  key: FilterKey;
  label: string;
  value?: string;
}

/** Human-readable chips for a filter set. Provider/entity names resolve server-side. */
export function getActiveFilters(
  state: FilterState,
  options?:
    | {
        providerLabel?: string | undefined;
        studioLabel?: string | undefined;
        characterLabel?: string | undefined;
      }
    | undefined,
): ActiveFilter[] {
  const filters: ActiveFilter[] = [];
  if (state.search) filters.push({ key: "search", label: state.search });
  state.genre.forEach((value) => filters.push({ key: "genre", label: value, value }));
  state.tag.forEach((value) => filters.push({ key: "tag", label: value, value }));
  state.genreExclude.forEach((value) =>
    filters.push({ key: "genreExclude", label: `Not ${value}`, value }),
  );
  state.tagExclude.forEach((value) =>
    filters.push({ key: "tagExclude", label: `Not ${value}`, value }),
  );
  state.format.forEach((value) =>
    filters.push({ key: "format", label: formatFilterValue(value), value }),
  );
  state.status.forEach((value) =>
    filters.push({ key: "status", label: formatFilterValue(value), value }),
  );
  if (state.season) {
    filters.push({
      key: "season",
      label: state.season.charAt(0) + state.season.slice(1).toLowerCase(),
    });
  }
  if (state.year) filters.push({ key: "year", label: state.year });
  if (state.country) filters.push({ key: "country", label: state.country });
  if (state.score) {
    filters.push({ key: "score", label: `Score ${state.score}+`, value: state.score });
  }
  if (state.popularity) {
    filters.push({
      key: "popularity",
      label: `Popularity ${compactNumber.format(Number(state.popularity))}+`,
      value: state.popularity,
    });
  }
  if (state.scoreMax) {
    filters.push({ key: "scoreMax", label: `Score ≤${state.scoreMax}`, value: state.scoreMax });
  }
  if (state.popularityMax) {
    filters.push({
      key: "popularityMax",
      label: `Popularity ≤${compactNumber.format(Number(state.popularityMax))}`,
      value: state.popularityMax,
    });
  }
  if (state.length) {
    filters.push({
      key: "length",
      label: LENGTH_LABEL.get(state.length) ?? state.length,
      value: state.length,
    });
  }
  state.source.forEach((value) =>
    filters.push({ key: "source", label: SOURCE_LABEL.get(value) ?? value, value }),
  );
  if (state.tagRank) {
    filters.push({
      key: "tagRank",
      label: `Tag rank ${state.tagRank}+`,
      value: state.tagRank,
    });
  }
  if (state.provider) {
    filters.push({
      key: "provider",
      label: options?.providerLabel ?? `Licensed by #${state.provider}`,
      value: state.provider,
    });
  }
  if (state.studio) {
    filters.push({
      key: "studio",
      label: options?.studioLabel ?? `Studio #${state.studio}`,
      value: state.studio,
    });
  }
  if (state.character) {
    filters.push({
      key: "character",
      label: options?.characterLabel ?? `Character #${state.character}`,
      value: state.character,
    });
  }
  if (state.decade) {
    filters.push({ key: "decade", label: `${state.decade}s`, value: state.decade });
  }
  if (state.isAdult) filters.push({ key: "isAdult", label: "18+" });
  return filters;
}

export function getFacetFilterCount(state: FilterState): number {
  return (
    state.genre.length +
    state.tag.length +
    state.genreExclude.length +
    state.tagExclude.length +
    state.format.length +
    state.status.length +
    Number(Boolean(state.season)) +
    Number(Boolean(state.year)) +
    Number(Boolean(state.country)) +
    Number(Boolean(state.score)) +
    Number(Boolean(state.popularity)) +
    Number(Boolean(state.scoreMax)) +
    Number(Boolean(state.popularityMax)) +
    Number(Boolean(state.length)) +
    state.source.length +
    Number(Boolean(state.tagRank)) +
    Number(Boolean(state.provider)) +
    Number(Boolean(state.studio)) +
    Number(Boolean(state.character)) +
    Number(Boolean(state.decade)) +
    Number(state.isAdult)
  );
}

export function getYears(count: number = 30): number[] {
  const currentYear = new Date().getFullYear();
  return Array.from({ length: count }, (_, i) => currentYear - i);
}

export { formatFilterValue, formatFormat, FORMAT_LABELS } from "./labels";
