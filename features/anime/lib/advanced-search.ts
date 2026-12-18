import { ALL_FORMATS, FILTER_FORMATS, FILTER_STATUSES, MANGA_FILTER_FORMATS } from "./filter-core";
import { MAX_SEARCH_CHARS } from "./filter-limits";
import { GENRES } from "./genres";

import type { MediaFormat, MediaStatus } from "../types/anime";
import type { Route } from "next";

export type SearchType = "all" | "anime" | "manga" | "characters" | "staff" | "studios" | "users";

export type SearchSort = "score" | "popular" | "newest" | "favourites" | "title";

export const SEARCH_SORT_OPTIONS: readonly { value: string; label: string }[] = [
  { value: "", label: "Best match" },
  { value: "score", label: "Top rated" },
  { value: "popular", label: "Popular" },
  { value: "newest", label: "Newest" },
  { value: "favourites", label: "Most favourited" },
  { value: "title", label: "Title A–Z" },
];

export const SEARCH_SORT_TO_API = {
  score: "SCORE_DESC",
  popular: "POPULARITY_DESC",
  newest: "START_DATE_DESC",
  favourites: "FAVOURITES_DESC",
  title: "TITLE_ROMAJI",
} as const satisfies Record<SearchSort, string>;

export interface SearchParamsState {
  query: string;
  type: SearchType;
  page: number;
  year?: number | undefined;
  score?: number | undefined;
  genre?: string | undefined;
  format?: MediaFormat | undefined;
  status?: MediaStatus | undefined;
  sort?: SearchSort | undefined;
}

export const SEARCH_TYPE_TABS: readonly { value: SearchType; label: string }[] = [
  { value: "all", label: "All" },
  { value: "anime", label: "Anime" },
  { value: "manga", label: "Manga" },
  { value: "characters", label: "Characters" },
  { value: "staff", label: "Staff" },
  { value: "studios", label: "Studios" },
  { value: "users", label: "Users" },
];

function isSearchType(value: string): value is SearchType {
  return SEARCH_TYPE_TABS.some((tab) => tab.value === value);
}

function firstString(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function canonicalEnum<T extends string>(
  value: string | undefined,
  allowed: readonly T[],
): T | undefined {
  const needle = value?.trim().toLowerCase();
  if (!needle) return undefined;
  return allowed.find((item) => item.toLowerCase() === needle);
}

export function parseSearchParams(
  searchParams: Record<string, string | string[] | undefined>,
): SearchParamsState {
  const query = (firstString(searchParams["q"]) ?? "").trim().slice(0, MAX_SEARCH_CHARS);
  const rawType = (firstString(searchParams["type"]) ?? "").trim().toLowerCase();
  const type = isSearchType(rawType) ? rawType : "all";

  const pageValue = firstString(searchParams["page"]) ?? "";
  const page = /^\d+$/.test(pageValue) ? Math.min(100, Math.max(1, Number(pageValue))) : 1;

  // Media facets belong to the anime/manga searches; the people, studio and
  // user searches have no filter vocabulary, so drop stale params instead of
  // carrying chips/flags that never affect the result list.
  if (!isMediaSearch(type)) {
    return {
      query,
      type,
      page,
      year: undefined,
      score: undefined,
      genre: undefined,
      format: undefined,
      status: undefined,
      sort: undefined,
    };
  }

  const yearValue = firstString(searchParams["year"]) ?? "";
  const year =
    /^\d{4}$/.test(yearValue) && Number(yearValue) >= 1900 && Number(yearValue) <= 2100
      ? Number(yearValue)
      : undefined;

  const scoreValue = firstString(searchParams["score"]) ?? "";
  const score =
    /^\d{1,3}$/.test(scoreValue) && Number(scoreValue) >= 0 && Number(scoreValue) <= 100
      ? Number(scoreValue)
      : undefined;

  const rawGenre = (firstString(searchParams["genre"]) ?? "").trim().toLowerCase();
  const genre = rawGenre
    ? GENRES.find((candidate) => candidate.toLowerCase() === rawGenre)
    : undefined;

  const allowedFormats =
    type === "manga" ? MANGA_FILTER_FORMATS : type === "anime" ? FILTER_FORMATS : ALL_FORMATS;
  const format = canonicalEnum(firstString(searchParams["format"]), allowedFormats);
  const status = canonicalEnum(firstString(searchParams["status"]), FILTER_STATUSES);

  const rawSort = (firstString(searchParams["sort"]) ?? "").trim().toLowerCase();
  const sort = Object.hasOwn(SEARCH_SORT_TO_API, rawSort) ? (rawSort as SearchSort) : undefined;

  return { query, type, page, year, score, genre, format, status, sort };
}

/** Defaults stay out of the URL; the query itself is always preserved. */
export function searchHref(params: SearchParamsState): Route<string> {
  const search = new URLSearchParams();
  if (params.query) search.set("q", params.query);
  if (params.type !== "all") search.set("type", params.type);
  if (params.page > 1) search.set("page", String(params.page));
  if (params.year !== undefined) search.set("year", String(params.year));
  if (params.score !== undefined) search.set("score", String(params.score));
  if (params.genre) search.set("genre", params.genre);
  if (params.format) search.set("format", params.format.toLowerCase());
  if (params.status) search.set("status", params.status.toLowerCase());
  if (params.sort) search.set("sort", params.sort);
  const query = search.toString();
  return `/search${query ? `?${query}` : ""}` as Route<string>;
}

export function isMediaSearch(type: SearchType): type is "anime" | "manga" {
  return type === "anime" || type === "manga";
}
