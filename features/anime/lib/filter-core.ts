import { MAX_GENRE_FILTERS, MAX_SEARCH_CHARS } from "./filter-limits";
import { GENRES } from "./genres";
import { SEASONS } from "./season";

import type {
  AnimeFilters,
  MediaCountry,
  MediaFormat,
  MediaStatus,
} from "@/features/anime/types/anime";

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

export const FILTER_FORMATS = [
  "TV",
  "TV_SHORT",
  "MOVIE",
  "SPECIAL",
  "OVA",
  "ONA",
  "MUSIC",
] as const satisfies readonly MediaFormat[];

export const FILTER_STATUSES = [
  "FINISHED",
  "RELEASING",
  "NOT_YET_RELEASED",
  "CANCELLED",
  "HIATUS",
] as const satisfies readonly MediaStatus[];

export const FILTER_COUNTRIES = [
  { value: "JP", label: "Japan" },
  { value: "KR", label: "South Korea" },
  { value: "CN", label: "China" },
  { value: "TW", label: "Taiwan" },
] as const satisfies readonly { value: MediaCountry; label: string }[];

export const FILTER_SEASONS = SEASONS.map((season) => ({
  value: season,
  label: season.charAt(0) + season.slice(1).toLowerCase(),
}));

const FILTER_COUNTRY_VALUES = FILTER_COUNTRIES.map(({ value }) => value);

export const FILTER_ADULT_GENRES = ["Ecchi", "Hentai"] as const;

export const MULTI_FILTER_KEYS = ["genre", "format", "status"] as const;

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

/** Case-sensitive membership test that narrows the value. */
function isOneOf<T extends string>(value: string, options: readonly T[]): value is T {
  return options.includes(value as T);
}

/** Trim, drop empties, and dedupe while preserving first-seen order. */
function uniqueValues(values: readonly string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

/**
 * Parse filter state from any search-param source.
 *
 * Unknown or malformed values are dropped rather than forwarded upstream, so an
 * AniList query can never receive an argument its schema rejects. A param the
 * app deliberately does not support (e.g. `studio`) is ignored here and never
 * reaches the cache key.
 */
export function readFilters(source: SearchParamSource): AnimeFilters {
  const filters: AnimeFilters = {};

  const genre = uniqueValues(source.getAll("genre"))
    .filter((value) => isOneOf(value, GENRES))
    .slice(0, MAX_GENRE_FILTERS);
  if (genre.length) filters.genre = genre;

  const format = uniqueValues(source.getAll("format")).filter((value) =>
    isOneOf(value, FILTER_FORMATS),
  );
  if (format.length) filters.format = format;

  const status = uniqueValues(source.getAll("status")).filter((value) =>
    isOneOf(value, FILTER_STATUSES),
  );
  if (status.length) filters.status = status;

  const season = source.get("season") ?? "";
  if (isOneOf(season, SEASON_VALUES)) filters.season = season;

  const year = source.get("year") ?? "";
  if (isValidFilterYear(year)) filters.year = Number(year);

  const country = source.get("country") ?? "";
  if (isOneOf(country, FILTER_COUNTRY_VALUES)) filters.country = country;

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

  return readFilters({
    get: (name) => scalarString(value[name]),
    getAll: (name) => stringValues(value[name]),
  });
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
  addList("format", filters.format);
  addList("status", filters.status);
  if (filters.season) parts.push(`season=${encodeURIComponent(filters.season)}`);
  if (filters.year) parts.push(`year=${filters.year}`);
  if (filters.country) parts.push(`country=${encodeURIComponent(filters.country)}`);
  if (filters.search) parts.push(`search=${encodeURIComponent(filters.search)}`);
  if (filters.isAdult !== undefined) parts.push(`isAdult=${filters.isAdult}`);

  return parts.sort().join(";");
}
