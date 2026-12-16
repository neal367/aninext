import {
  MAX_GENRE_FILTERS,
  MAX_SEARCH_CHARS,
  MAX_TAG_CHARS,
  MAX_TAG_FILTERS,
} from "./filter-limits";
import {
  ALL_FORMATS,
  FILTER_COUNTRIES,
  FILTER_DECADES,
  FILTER_LENGTHS,
  FILTER_SEASONS,
  FILTER_SORTS,
  FILTER_SOURCES,
  FILTER_STATUSES,
} from "./filter-vocabulary";
import { GENRES } from "./genres";

import type { AnimeFilters, MediaSort } from "@/features/anime/types/anime";

export {
  ALL_FORMATS,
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
} from "./filter-vocabulary";
export type { FilterSortOption } from "./filter-vocabulary";

/**
 * Filter vocabulary and the one parser that applies it.
 *
 * This is the lowest filter layer: the value lists, what counts as valid input,
 * and how a filter set is keyed. It knows nothing about React or about how the
 * UI renders a filter, so both doors can depend on it without either depending
 * on the other:
 *
 * - `parse-filters.ts` adapts a Server Component's `searchParams` record.
 * - `filter-constants.ts` adapts `useSearchParams()` into the form view-model.
 *
 * Those two used to carry their own copies of these rules — the same whitelists,
 * the same year check, the same dedupe — so a filter added to one silently
 * disagreed with the other.
 */

const FILTER_COUNTRY_VALUES = FILTER_COUNTRIES.map(({ value }) => value);

const SOURCE_BY_LOWER = new Map(
  FILTER_SOURCES.map(({ value }) => [value.toLowerCase(), value] as const),
);

const SORT_BY_PARAM = new Map<string, MediaSort>(
  FILTER_SORTS.map(({ param, value }) => [param, value] as const),
);

const SORT_PARAM_BY_VALUE = new Map<string, string>(
  FILTER_SORTS.map(({ param, value }) => [value, param] as const),
);

const SEASON_VALUES = FILTER_SEASONS.map(({ value }) => value);

/** A four-digit year within the range AniList can answer for. */
export function isValidFilterYear(value: string): boolean {
  const year = Number(value);
  return /^\d{4}$/.test(value) && Number.isInteger(year) && year >= 1900 && year <= 2100;
}

/** The minimal shape both a Server Component's searchParams and the URL API satisfy. */
export interface SearchParamSource {
  get(name: string): string | null;
  getAll(name: string): string[];
}

/**
 * A case-insensitive lookup from a URL spelling to its canonical value.
 *
 * Enum filters are written lowercase in URLs (`?genre=sci-fi`, `?format=tv_short`),
 * but AniList expects its own casing. Every reader normalises through these maps,
 * so a hand-edited or old uppercase link resolves to the same filter set.
 */
function lowerLookup<T extends string>(values: readonly T[]): Map<string, T> {
  return new Map(values.map((value) => [value.toLowerCase(), value]));
}

const GENRE_BY_LOWER = lowerLookup(GENRES);

const FORMAT_BY_LOWER = lowerLookup(ALL_FORMATS);

const STATUS_BY_LOWER = lowerLookup(FILTER_STATUSES);

const SEASON_BY_LOWER = lowerLookup(SEASON_VALUES);

const COUNTRY_BY_LOWER = lowerLookup(FILTER_COUNTRY_VALUES);

/** Trim, drop empties, and dedupe while preserving first-seen order. */
function uniqueValues(values: readonly string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

/** Canonicalise repeated values, dropping unknown spellings and duplicates. */
function canonicalValues<T extends string>(
  values: readonly string[],
  lookup: ReadonlyMap<string, T>,
): T[] {
  return [
    ...new Set(
      uniqueValues(values)
        .map((value) => lookup.get(value.toLowerCase()))
        .filter((value): value is T => value !== undefined),
    ),
  ];
}

/**
 * Parse filter state from any search-param source.
 *
 * Unknown or malformed values are dropped rather than forwarded upstream, so an
 * AniList query can never receive an argument its schema rejects. Unknown query
 * params are ignored here and never reach the cache key.
 */
export function readFilters(source: SearchParamSource): AnimeFilters {
  const filters: AnimeFilters = {};

  const genre = canonicalValues(source.getAll("genre"), GENRE_BY_LOWER).slice(0, MAX_GENRE_FILTERS);
  if (genre.length) filters.genre = genre;

  const tag = uniqueValues(source.getAll("tag"))
    .filter((value) => value.length <= MAX_TAG_CHARS)
    .slice(0, MAX_TAG_FILTERS);
  if (tag.length) filters.tag = tag;

  const genreExclude = canonicalValues(source.getAll("genreExclude"), GENRE_BY_LOWER).slice(
    0,
    MAX_GENRE_FILTERS,
  );
  if (genreExclude.length) filters.genreExclude = genreExclude;

  const tagExclude = uniqueValues(source.getAll("tagExclude"))
    .filter((value) => value.length <= MAX_TAG_CHARS)
    .slice(0, MAX_TAG_FILTERS);
  if (tagExclude.length) filters.tagExclude = tagExclude;

  const format = canonicalValues(source.getAll("format"), FORMAT_BY_LOWER);
  if (format.length) filters.format = format;

  const status = canonicalValues(source.getAll("status"), STATUS_BY_LOWER);
  if (status.length) filters.status = status;

  const formatExclude = canonicalValues(source.getAll("formatExclude"), FORMAT_BY_LOWER);
  if (formatExclude.length) filters.formatExclude = formatExclude;

  const statusExclude = canonicalValues(source.getAll("statusExclude"), STATUS_BY_LOWER);
  if (statusExclude.length) filters.statusExclude = statusExclude;

  const season = SEASON_BY_LOWER.get((source.get("season") ?? "").trim().toLowerCase());
  if (season) filters.season = season;

  const year = source.get("year") ?? "";
  if (isValidFilterYear(year)) filters.year = Number(year);

  const country = COUNTRY_BY_LOWER.get((source.get("country") ?? "").trim().toLowerCase());
  if (country) filters.country = country;

  const sort = SORT_BY_PARAM.get((source.get("sort") ?? "").trim().toLowerCase());
  if (sort) filters.sort = sort;

  const score = source.get("score") ?? "";
  if (/^\d{1,3}$/.test(score)) {
    const value = Number(score);
    if (value >= 0 && value <= 100) filters.score = value;
  }

  const popularity = source.get("popularity") ?? "";
  if (/^\d{1,9}$/.test(popularity)) {
    const value = Number(popularity);
    if (value > 0) filters.popularity = value;
  }

  const scoreMax = source.get("scoreMax") ?? "";
  if (/^\d{1,3}$/.test(scoreMax)) {
    const value = Number(scoreMax);
    if (value >= 0 && value <= 100) filters.scoreMax = value;
  }

  const popularityMax = source.get("popularityMax") ?? "";
  if (/^\d{1,9}$/.test(popularityMax)) {
    const value = Number(popularityMax);
    if (value > 0) filters.popularityMax = value;
  }

  const tagRank = source.get("tagRank") ?? "";
  if (/^\d{1,3}$/.test(tagRank)) {
    const value = Number(tagRank);
    if (value >= 0 && value <= 100) filters.tagRank = value;
  }

  const provider = source.get("provider") ?? "";
  if (/^\d{1,9}$/.test(provider)) {
    const value = Number(provider);
    if (value > 0) filters.provider = value;
  }

  const studio = source.get("studio") ?? "";
  if (/^\d{1,9}$/.test(studio)) {
    const value = Number(studio);
    if (value > 0) filters.studioId = value;
  }

  const character = source.get("character") ?? "";
  if (/^\d{1,9}$/.test(character)) {
    const value = Number(character);
    if (value > 0) filters.characterId = value;
  }

  const length = (source.get("length") ?? "").trim().toLowerCase();
  const lengthValue = FILTER_LENGTHS.find(({ value }) => value === length)?.value;
  if (lengthValue) filters.length = lengthValue;

  const sources = canonicalValues(source.getAll("source"), SOURCE_BY_LOWER);
  if (sources.length) filters.sources = sources;

  const decade = Number(source.get("decade") ?? "");
  if (FILTER_DECADES.some((value) => value === decade)) filters.decade = decade;

  const search = (source.get("search") ?? "").trim().slice(0, MAX_SEARCH_CHARS);
  if (search) filters.search = search;

  const isAdult = source.get("isAdult");
  if (isAdult === "true") filters.isAdult = true;
  else if (isAdult === "false") filters.isAdult = false;

  return filters;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function scalarString(value: unknown): string | null {
  if (typeof value === "string") return value;
  // `AnimeFilters` uses real numbers/booleans for year and isAdult, while the
  // URL reader speaks strings; the adapter normalises those two shapes without
  // accepting arbitrary objects.
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "boolean") return String(value);
  return null;
}

function stringValues(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string");
  }
  const single = scalarString(value);
  return single === null ? [] : [single];
}

/**
 * Runtime validation for values that crossed the Server Action boundary.
 *
 * TypeScript types disappear before the client serialises action arguments, so
 * `filters` there is untrusted data. Re-run it through the same parser as the
 * URL doors, dropping non-strings and capping free-text fields, so a crafted
 * action call cannot create an unbounded cache key or forward junk to AniList.
 */
export function normalizeFilters(value: unknown): AnimeFilters {
  if (!isRecord(value)) return {};

  const sortValue = scalarString(value["sort"]);
  const sortParam = sortValue === null ? null : (SORT_PARAM_BY_VALUE.get(sortValue) ?? sortValue);

  return readFilters({
    // Domain filters carry `studioId`/`characterId` and `sources[]`; the URL
    // params are `studio`/`character`/`source`. Accept either spelling so a
    // faithful round-trip loses nothing.
    get: (name) =>
      name === "sort"
        ? sortParam
        : scalarString(
            name === "studio"
              ? (value["studioId"] ?? value["studio"])
              : name === "character"
                ? (value["characterId"] ?? value["character"])
                : value[name],
          ),
    getAll: (name) =>
      stringValues(name === "source" ? (value["sources"] ?? value["source"]) : value[name]),
  });
}

/**
 * Enum-valued filters written lowercase in URLs.
 *
 * Search keeps the visitor's exact casing, and year/isAdult have no case to
 * normalise. Parsing maps every spelling back to the value AniList expects.
 */
const LOWERCASE_PARAM_KEYS = new Set([
  "genre",
  "genreExclude",
  "format",
  "status",
  "formatExclude",
  "statusExclude",
  "season",
  "country",
  "length",
  "source",
]);

/**
 * The URL spelling of a filter value.
 *
 * AniList enums are uppercase (`TV_SHORT`), which is noisy in an address bar.
 * Enum filters are written lowercase; `readFilters` accepts either spelling, so
 * links shared before this rule still resolve to the same filters.
 */
export function filterParamValue(key: string, value: string): string {
  if (key === "sort") return SORT_PARAM_BY_VALUE.get(value) ?? value;
  return LOWERCASE_PARAM_KEYS.has(key) ? value.toLowerCase() : value;
}

/** Whether a stored query value denotes the same filter as `value`. */
export function isSameFilterParam(key: string, stored: string, value: string): boolean {
  if (key === "sort") {
    const storedParam = SORT_PARAM_BY_VALUE.get(stored) ?? stored;
    const valueParam = SORT_PARAM_BY_VALUE.get(value) ?? value;
    return storedParam === valueParam;
  }
  return LOWERCASE_PARAM_KEYS.has(key)
    ? stored.toLowerCase() === value.toLowerCase()
    : stored === value;
}

/**
 * A stable, order-independent key for a filter set.
 *
 * Used as part of a cache tag and as the key for the persisted browse position,
 * so two URLs describing the same filters must hash identically: lists are
 * sorted and every value is encoded.
 */
export function buildFilterHash(filters: AnimeFilters): string {
  const parts: string[] = [];

  const addList = (key: string, list?: string[]) => {
    if (list?.length) parts.push(`${key}=${list.slice().sort().map(encodeURIComponent).join(",")}`);
  };

  addList("genre", filters.genre);
  addList("tag", filters.tag);
  addList("genreExclude", filters.genreExclude);
  addList("tagExclude", filters.tagExclude);
  addList("format", filters.format);
  addList("status", filters.status);
  addList("formatExclude", filters.formatExclude);
  addList("statusExclude", filters.statusExclude);
  if (filters.season) parts.push(`season=${encodeURIComponent(filters.season)}`);
  if (filters.year) parts.push(`year=${filters.year}`);
  if (filters.country) parts.push(`country=${encodeURIComponent(filters.country)}`);
  if (filters.search) parts.push(`search=${encodeURIComponent(filters.search)}`);
  if (filters.isAdult !== undefined) parts.push(`isAdult=${filters.isAdult}`);
  if (filters.sort) parts.push(`sort=${filters.sort}`);
  if (filters.score !== undefined) parts.push(`score=${filters.score}`);
  if (filters.popularity !== undefined) parts.push(`popularity=${filters.popularity}`);
  if (filters.scoreMax !== undefined) parts.push(`scoreMax=${filters.scoreMax}`);
  if (filters.popularityMax !== undefined) parts.push(`popularityMax=${filters.popularityMax}`);
  if (filters.length) parts.push(`length=${filters.length}`);
  addList("source", filters.sources);
  if (filters.tagRank !== undefined) parts.push(`tagRank=${filters.tagRank}`);
  if (filters.provider !== undefined) parts.push(`provider=${filters.provider}`);
  if (filters.studioId !== undefined) parts.push(`studio=${filters.studioId}`);
  if (filters.characterId !== undefined) parts.push(`character=${filters.characterId}`);
  if (filters.decade !== undefined) parts.push(`decade=${filters.decade}`);

  return parts.sort().join(";");
}
