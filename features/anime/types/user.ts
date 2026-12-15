import type {
  FuzzyDate,
  Media,
  MediaCoverImage,
  MediaFormat,
  MediaStatus,
  MediaTitle,
  MediaType,
  PageInfo,
} from "./media";
import type { SearchPerson, SearchStudio } from "./people";

export type MediaListStatus =
  | "CURRENT"
  | "PLANNING"
  | "COMPLETED"
  | "DROPPED"
  | "PAUSED"
  | "REPEATING";

/** `MediaListSort` values offered on public profile lists. */
export type MediaListSort =
  | "UPDATED_TIME_DESC"
  | "SCORE_DESC"
  | "PROGRESS_DESC"
  | "MEDIA_TITLE_ROMAJI"
  | "MEDIA_POPULARITY_DESC";

export interface UserStats {
  count: number;
  meanScore: number;
  minutesWatched?: number | undefined;
  episodesWatched?: number | undefined;
  chaptersRead?: number | undefined;
  volumesRead?: number | undefined;
}

export interface UserFavourites {
  anime: Media[];
  manga: Media[];
  characters: SearchPerson[];
  staff: SearchPerson[];
  studios: SearchStudio[];
}

export interface UserProfile {
  id: number;
  name: string;
  about?: string | undefined;
  avatar: { large?: string | undefined; medium?: string | undefined };
  bannerImage?: string | undefined;
  createdAt?: number | undefined;
  siteUrl?: string | undefined;
  statistics: {
    anime: UserStats;
    manga: UserStats;
  };
  favourites: UserFavourites;
  /** Status/release-year breakdowns fetched with the profile header. */
  insights: UserInsights;
  /** Favoured genres/tags/people/studios and activity history. */
  stats: UserStatsInsights | null;
}

/** The slim media shape on a public list row. */
export interface UserListMedia {
  id: number;
  type?: MediaType | undefined;
  title: MediaTitle;
  coverImage: MediaCoverImage;
  format?: MediaFormat | undefined;
  status?: MediaStatus | undefined;
  episodes?: number | undefined;
  chapters?: number | undefined;
  volumes?: number | undefined;
  averageScore?: number | undefined;
}

export interface UserListEntry {
  id: number;
  status: MediaListStatus;
  progress: number;
  progressVolumes?: number | undefined;
  score?: number | undefined;
  updatedAt?: number | undefined;
  notes?: string | undefined;
  repeat?: number | undefined;
  priority?: number | undefined;
  startedAt?: FuzzyDate | undefined;
  completedAt?: FuzzyDate | undefined;
  media?: UserListMedia | undefined;
}

/** One named list from a user's public `MediaListCollection`. */
export interface UserListGroup {
  name: string;
  isCustomList: boolean;
  status?: string | undefined;
  entries: UserListEntry[];
  /** Total entries before the cache-friendly top-N slice in `entries`. */
  totalEntries?: number | undefined;
}

export interface UserActivityPoint {
  /** Epoch seconds (UTC midnight of the activity day). */
  date: number;
  amount: number;
  level: number;
}

export interface UserFavouredAmount<T> {
  value: T;
  amount: number;
}

/** `User.stats` favoured-* aggregates + activity history for one profile. */
export interface UserStatsInsights {
  activityHistory: UserActivityPoint[];
  favouredGenres: UserFavouredAmount<string>[];
  favouredTags: UserFavouredAmount<{ id: number; name: string }>[];
  favouredActors: UserFavouredAmount<SearchPerson>[];
  favouredStaff: UserFavouredAmount<SearchPerson>[];
  favouredStudios: UserFavouredAmount<SearchStudio>[];
}

export interface UserStatusStat {
  status: string;
  count: number;
}

export interface UserReleaseYearStat {
  releaseYear: number;
  count: number;
}

export interface UserInsights {
  anime: {
    statuses: UserStatusStat[];
    releaseYears: UserReleaseYearStat[];
  };
  manga: {
    statuses: UserStatusStat[];
    releaseYears: UserReleaseYearStat[];
  };
}

export interface UserCustomLists {
  anime: UserListGroup[];
  manga: UserListGroup[];
}

export interface UserListPage {
  entries: UserListEntry[];
  pageInfo: PageInfo;
}
