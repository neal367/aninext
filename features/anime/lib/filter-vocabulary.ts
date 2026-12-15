import { SEASONS } from "./season";

import type {
  EpisodeLength,
  MediaCountry,
  MediaFormat,
  MediaSource,
  MediaSort,
  MediaStatus,
} from "@/features/anime/types/anime";

export const FILTER_FORMATS = [
  "TV",
  "TV_SHORT",
  "MOVIE",
  "SPECIAL",
  "OVA",
  "ONA",
  "MUSIC",
] as const satisfies readonly MediaFormat[];

/** Manga formats; kept separate so anime browse never offers them. */
export const MANGA_FILTER_FORMATS = [
  "MANGA",
  "NOVEL",
  "ONE_SHOT",
] as const satisfies readonly MediaFormat[];

export const ALL_FORMATS = [...FILTER_FORMATS, ...MANGA_FILTER_FORMATS] as const;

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

export const FILTER_SOURCES = [
  { value: "MANGA", label: "Manga" },
  { value: "LIGHT_NOVEL", label: "Light novel" },
  { value: "ORIGINAL", label: "Original" },
  { value: "VISUAL_NOVEL", label: "Visual novel" },
  { value: "VIDEO_GAME", label: "Video game" },
  { value: "NOVEL", label: "Novel" },
  { value: "WEB_NOVEL", label: "Web novel" },
  { value: "COMIC", label: "Comic" },
  { value: "GAME", label: "Game" },
  { value: "ANIME", label: "Anime" },
  { value: "LIVE_ACTION", label: "Live action" },
  { value: "DOUJINSHI", label: "Doujinshi" },
  { value: "MULTIMEDIA_PROJECT", label: "Multimedia project" },
  { value: "PICTURE_BOOK", label: "Picture book" },
  { value: "OTHER", label: "Other" },
] as const satisfies readonly { value: MediaSource; label: string }[];

export const FILTER_LENGTHS = [
  { value: "short", label: "Short (≤12)" },
  { value: "medium", label: "Medium (13–24)" },
  { value: "long", label: "Long (25–49)" },
  { value: "very-long", label: "Very long (50+)" },
] as const satisfies readonly { value: EpisodeLength; label: string }[];

/** Same buckets, measured in chapters for manga. */
export const MANGA_FILTER_LENGTHS = [
  { value: "short", label: "Short · ≤12 ch" },
  { value: "medium", label: "Medium · 13–24 ch" },
  { value: "long", label: "Long · 25–49 ch" },
  { value: "very-long", label: "Very long · 50+ ch" },
] as const satisfies readonly { value: EpisodeLength; label: string }[];

export interface FilterSortOption {
  value: MediaSort;
  param: string;
  label: string;
  media?: "ANIME" | "MANGA";
}

export const FILTER_SORTS: readonly FilterSortOption[] = [
  { value: "TRENDING_DESC", param: "trending", label: "Trending" },
  { value: "POPULARITY_DESC", param: "popular", label: "Popular" },
  { value: "SCORE_DESC", param: "score", label: "Top rated" },
  { value: "START_DATE_DESC", param: "newest", label: "Newest" },
  { value: "START_DATE", param: "oldest", label: "Oldest" },
  { value: "FAVOURITES_DESC", param: "favourites", label: "Most favourited" },
  { value: "TITLE_ROMAJI", param: "title", label: "Title A–Z" },
  { value: "UPDATED_AT_DESC", param: "updated", label: "Recently updated" },
  { value: "END_DATE_DESC", param: "ended", label: "Recently ended" },
  { value: "EPISODES_DESC", param: "episodes", label: "Most episodes", media: "ANIME" },
  { value: "DURATION_DESC", param: "duration", label: "Longest episodes", media: "ANIME" },
  { value: "CHAPTERS_DESC", param: "chapters", label: "Most chapters", media: "MANGA" },
  { value: "VOLUMES_DESC", param: "volumes", label: "Most volumes", media: "MANGA" },
];

export const FILTER_DECADES = [2020, 2010, 2000, 1990, 1980] as const;

export const FILTER_ADULT_GENRES = ["Ecchi", "Hentai"] as const;

export const MULTI_FILTER_KEYS = [
  "genre",
  "tag",
  "genreExclude",
  "tagExclude",
  "format",
  "status",
  "formatExclude",
  "statusExclude",
  "source",
] as const;

export function formatsForMediaType(mediaType: "ANIME" | "MANGA"): readonly MediaFormat[] {
  return mediaType === "MANGA" ? MANGA_FILTER_FORMATS : FILTER_FORMATS;
}
