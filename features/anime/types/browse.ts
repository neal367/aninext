import type {
  Media,
  MediaCountry,
  MediaFormat,
  MediaSeason,
  MediaSort,
  MediaSource,
  MediaStatus,
  PageInfo,
} from "./media";
import type { SearchPerson, SearchStudio } from "./people";
import type { AnimeCollectionId, MangaCollectionId } from "@/lib/collection-routes";

/** Episode-count buckets used by the browse filters. */
export type EpisodeLength = "short" | "medium" | "long" | "very-long";

export type AnimeCollection = AnimeCollectionId;

/** Manga has no seasons; `newest` replaces the anime-only all-time/seasonal pair. */
export type MangaCollection = MangaCollectionId;

export type BrowseCollection = AnimeCollection | MangaCollection;

export interface AnimeFilters {
  genre?: string[] | undefined;
  tag?: string[] | undefined;
  genreExclude?: string[] | undefined;
  tagExclude?: string[] | undefined;
  format?: MediaFormat[] | undefined;
  status?: MediaStatus[] | undefined;
  /** Formats excluded via `format_not_in` (still type-scoped in the query). */
  formatExclude?: MediaFormat[] | undefined;
  /** Statuses excluded via `status_not_in`. */
  statusExclude?: MediaStatus[] | undefined;
  season?: MediaSeason | undefined;
  year?: number | undefined;
  country?: MediaCountry | undefined;
  search?: string | undefined;
  isAdult?: boolean | undefined;
  /** Result ordering; absent means the collection's configured sort. */
  sort?: MediaSort | undefined;
  /** Minimum average score, 0–100. */
  score?: number | undefined;
  /** Minimum AniList popularity. */
  popularity?: number | undefined;
  /** Maximum average score, 0–100 (inclusive). */
  scoreMax?: number | undefined;
  /** Maximum AniList popularity (inclusive). */
  popularityMax?: number | undefined;
  length?: EpisodeLength | undefined;
  sources?: MediaSource[] | undefined;
  /** Minimum AniList tag rank (0–100) for tag matches. */
  tagRank?: number | undefined;
  /** External-link source id to require as licensor/streamer. */
  provider?: number | undefined;
  /** Studio catalog mode: browse one studio's media via `Studio.media`. */
  studioId?: number | undefined;
  /** Character catalog mode: browse one character's appearances. */
  characterId?: number | undefined;
  /** Decade start year, e.g. 2020 for the 2020s. */
  decade?: number | undefined;
}

/** One streaming/info source from `ExternalLinkSourceCollection`. */
export interface ExternalLinkSourceOption {
  id: number;
  site: string;
}

/** The subset of an AniList tag needed by the filter picker and tag routes. */
export interface TagOption {
  name: string;
  category?: string | undefined;
}

export interface SearchUser {
  id: number;
  name: string;
  avatar: { medium?: string | undefined; large?: string | undefined };
  animeCount?: number | undefined;
  minutesWatched?: number | undefined;
  chaptersRead?: number | undefined;
}

export interface GlobalSearchResults {
  anime: Media[];
  manga: Media[];
  characters: SearchPerson[];
  staff: SearchPerson[];
  studios: SearchStudio[];
  users: SearchUser[];
}

export interface AdvancedMediaSearch {
  type: "anime" | "manga";
  media: Media[];
  pageInfo: PageInfo;
}

export interface AdvancedPeopleSearch {
  type: "characters" | "staff";
  people: SearchPerson[];
  pageInfo: PageInfo;
}

export interface AdvancedStudioSearch {
  type: "studios";
  studios: SearchStudio[];
  pageInfo: PageInfo;
}

export interface AdvancedUserSearch {
  type: "users";
  users: SearchUser[];
  pageInfo: PageInfo;
}

export type AdvancedSearchResult =
  | AdvancedMediaSearch
  | AdvancedPeopleSearch
  | AdvancedStudioSearch
  | AdvancedUserSearch;
