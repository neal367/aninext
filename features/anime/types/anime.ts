export interface MediaTitle {
  romaji?: string | undefined;
  english?: string | undefined;
  native?: string | undefined;
  userPreferred?: string | undefined;
}

export interface MediaCoverImage {
  extraLarge?: string | undefined;
  large?: string | undefined;
  medium?: string | undefined;
  color?: string | undefined;
}

export interface Studio {
  id: number;
  name: string;
  siteUrl?: string | undefined;
}

export type MediaType = "ANIME" | "MANGA";

export type MediaFormat =
  | "TV"
  | "TV_SHORT"
  | "MOVIE"
  | "SPECIAL"
  | "OVA"
  | "ONA"
  | "MUSIC"
  | "MANGA"
  | "NOVEL"
  | "ONE_SHOT";

export type MediaStatus = "FINISHED" | "RELEASING" | "NOT_YET_RELEASED" | "CANCELLED" | "HIATUS";

export type MediaSeason = "WINTER" | "SPRING" | "SUMMER" | "FALL";

export type MediaCountry = "JP" | "KR" | "CN" | "TW";

export type MediaSort =
  | "TRENDING_DESC"
  | "POPULARITY_DESC"
  | "SCORE_DESC"
  | "START_DATE_DESC"
  | "START_DATE"
  | "FAVOURITES_DESC"
  | "TITLE_ROMAJI"
  | "UPDATED_AT_DESC"
  | "END_DATE_DESC"
  | "EPISODES_DESC"
  | "DURATION_DESC"
  | "CHAPTERS_DESC"
  | "VOLUMES_DESC";

/** The full AniList `MediaSource` enum (15 values). */
export type MediaSource =
  | "ORIGINAL"
  | "MANGA"
  | "LIGHT_NOVEL"
  | "VISUAL_NOVEL"
  | "VIDEO_GAME"
  | "NOVEL"
  | "WEB_NOVEL"
  | "OTHER"
  | "DOUJINSHI"
  | "ANIME"
  | "LIVE_ACTION"
  | "GAME"
  | "COMIC"
  | "MULTIMEDIA_PROJECT"
  | "PICTURE_BOOK";

/** Episode-count buckets used by the browse filters. */
export type EpisodeLength = "short" | "medium" | "long" | "very-long";

export interface Media {
  id: number;
  type?: MediaType | undefined;
  idMal?: number | undefined;
  title: MediaTitle;
  coverImage: MediaCoverImage;
  bannerImage?: string | undefined;
  description?: string | undefined;
  format?: MediaFormat | undefined;
  status?: MediaStatus | undefined;
  episodes?: number | undefined;
  duration?: number | undefined;
  chapters?: number | undefined;
  volumes?: number | undefined;
  season?: MediaSeason | undefined;
  seasonYear?: number | undefined;
  startDate?: FuzzyDate | undefined;
  endDate?: FuzzyDate | undefined;
  countryOfOrigin?: MediaCountry | undefined;
  genres: string[];
  synonyms?: string[] | undefined;
  averageScore?: number | undefined;
  meanScore?: number | undefined;
  weightedScore?: number | undefined;
  isLicensed?: boolean | undefined;
  popularity?: number | undefined;
  favourites?: number | undefined;
  source?: string | undefined;
  studios?: { nodes: Studio[] } | undefined;
  nextAiringEpisode?:
    | {
        episode: number;
        airingAt: number;
        timeUntilAiring: number;
      }
    | undefined;
  streamingEpisodes?: StreamingEpisode[] | undefined;
  trailer?: Trailer | undefined;
  externalLinks?: MediaExternalLink[] | undefined;
  tags?: MediaTag[] | undefined;
  stats?: MediaStats | undefined;
  rankings?: MediaRank[] | undefined;
  trends?: MediaTrend[] | undefined;
}

export interface MediaTrend {
  date: number;
  trending: number;
  averageScore?: number | undefined;
  popularity?: number | undefined;
}

export interface Trailer {
  id?: string | undefined;
  site?: string | undefined;
  thumbnail?: string | undefined;
}

export interface StreamingEpisode {
  id?: number | undefined;
  title?: string | undefined;
  thumbnail?: string | undefined;
  url?: string | undefined;
  site?: string | undefined;
}

export interface PageInfo {
  total: number;
  hasNextPage: boolean;
}

/**
 * Dub languages fetched for `voiceActors(language:)`. AniList rejects more
 * than eight aliases of one field in a single selection set ("may use at
 * most 8 response keys"), so HEBREW and HUNGARIAN from the full
 * `StaffLanguage` enum are deliberately not fetched.
 */
export type StaffLanguage =
  | "JAPANESE"
  | "ENGLISH"
  | "KOREAN"
  | "ITALIAN"
  | "SPANISH"
  | "PORTUGUESE"
  | "FRENCH"
  | "GERMAN";

export const STAFF_LANGUAGES: readonly StaffLanguage[] = [
  "JAPANESE",
  "ENGLISH",
  "KOREAN",
  "ITALIAN",
  "SPANISH",
  "PORTUGUESE",
  "FRENCH",
  "GERMAN",
] as const;

export interface VoiceActorCredit {
  id: number;
  name: { full: string };
  image: { medium: string };
}

export interface CharacterEdge {
  role: string;
  /** Voice credits keyed by dub language; absent languages have no dub cast. */
  voiceActorsByLanguage: Partial<Record<StaffLanguage, VoiceActorCredit[]>>;
  node: {
    id: number;
    name: { full: string };
    image: { medium: string };
  };
}

export interface StaffEdge {
  role: string;
  node: {
    id: number;
    name: { full: string };
    image: { medium: string };
  };
}

export interface RelationEdge {
  relationType: string;
  /** AniList returns a null node when the related entry was removed. */
  node:
    | (Pick<
        Media,
        | "id"
        | "title"
        | "coverImage"
        | "format"
        | "seasonYear"
        | "episodes"
        | "chapters"
        | "volumes"
        | "status"
        | "averageScore"
        | "startDate"
      > & {
        type?: string | undefined;
        siteUrl?: string | undefined;
        relationType?: string | undefined;
      })
    | null;
}

export interface RecommendationNode {
  /** AniList returns null when the recommended entry was removed or hidden. */
  mediaRecommendation: Media | null;
  /** Community votes for this pairing. */
  rating?: number | undefined;
  user?: { id: number; name: string } | undefined;
}

export interface AiringScheduleNode {
  episode: number;
  airingAt: number;
  media?:
    | (Media & {
        externalLinks?: MediaExternalLink[] | undefined;
      })
    | undefined;
}

export interface MediaExternalLink {
  url: string;
  site: string;
  type?: string | undefined;
  icon?: string | undefined;
  color?: string | undefined;
}

export interface MediaTag {
  id: number;
  name: string;
  description?: string | undefined;
  category?: string | undefined;
  /** 0–100 relevance, used to order the tag list. */
  rank?: number | undefined;
  isGeneralSpoiler?: boolean | undefined;
  isMediaSpoiler?: boolean | undefined;
  isAdult?: boolean | undefined;
}

export interface MediaRank {
  rank: number;
  /** `RATED` or `POPULAR`. */
  type: string;
  format?: MediaFormat | undefined;
  year?: number | undefined;
  season?: MediaSeason | undefined;
  allTime?: boolean | undefined;
  context?: string | undefined;
}

export interface ScoreDistribution {
  score: number;
  amount: number;
}

export interface StatusDistribution {
  status: string;
  amount: number;
}

export interface MediaStats {
  scoreDistribution: ScoreDistribution[];
  statusDistribution: StatusDistribution[];
  /** Average score after each episode; empty for manga and unreleased titles. */
  airingProgression: AiringProgressionPoint[];
}

export interface AiringProgressionPoint {
  episode: number;
  score: number;
}

export interface Review {
  id: number;
  summary?: string | undefined;
  body?: string | undefined;
  rating?: number | undefined;
  ratingAmount?: number | undefined;
  score?: number | undefined;
  createdAt?: number | undefined;
  updatedAt?: number | undefined;
  siteUrl?: string | undefined;
  user: {
    id?: number | undefined;
    name: string;
    avatar?: { medium?: string | undefined } | undefined;
  };
  media?:
    | {
        id: number;
        type?: MediaType | undefined;
        title: MediaTitle;
        coverImage: MediaCoverImage;
      }
    | undefined;
}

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

export interface UserListPage {
  entries: UserListEntry[];
  pageInfo: PageInfo;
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

export interface FuzzyDate {
  year?: number | undefined;
  month?: number | undefined;
  day?: number | undefined;
}

/** The slim media shape shown on staff, character and studio pages. */
export interface EntityMedia {
  id: number;
  type?: string | undefined;
  title: MediaTitle;
  coverImage: MediaCoverImage;
  format?: MediaFormat | undefined;
  seasonYear?: number | undefined;
  averageScore?: number | undefined;
}

export interface StaffRoleEdge {
  staffRole: string;
  node: EntityMedia;
}

export interface StaffVoiceEdge {
  characters: { id: number; name: { full: string } }[];
  node: EntityMedia;
}

export interface StaffProfile {
  id: number;
  name: { full: string; native?: string | undefined };
  image: { large?: string | undefined; medium?: string | undefined };
  description?: string | undefined;
  language?: string | undefined;
  primaryOccupations?: string[] | undefined;
  gender?: string | undefined;
  dateOfBirth?: FuzzyDate | undefined;
  dateOfDeath?: FuzzyDate | undefined;
  age?: number | undefined;
  yearsActive?: number[] | undefined;
  homeTown?: string | undefined;
  bloodType?: string | undefined;
  height?: HeightInfo | undefined;
  favourites?: number | undefined;
  siteUrl?: string | undefined;
  staffMedia: StaffRoleEdge[];
  characterMedia: StaffVoiceEdge[];
}

/** AniList `HeightValue`: metric centimeters plus a human imperial string. */
export interface HeightValue {
  metric?: number | undefined;
  imperial?: string | undefined;
}

/** AniList `Height` object: a single stated height, or a min–max range. */
export interface HeightInfo {
  initial?: HeightValue | undefined;
  min?: HeightValue | undefined;
  max?: HeightValue | undefined;
}

export interface CharacterRoleEdge {
  characterRole: string;
  voiceActors: { id: number; name: { full: string } }[];
  voiceActorsEnglish: { id: number; name: { full: string } }[];
  node: EntityMedia;
}

export interface ActivityUser {
  id?: number | undefined;
  name: string;
  avatar?: { medium?: string | undefined } | undefined;
}

export interface TextActivityItem {
  kind: "text";
  id: number;
  text: string;
  createdAt: number;
  likeCount: number;
  replyCount: number;
  siteUrl?: string | undefined;
  user: ActivityUser;
}

export interface ListActivityItem {
  kind: "list";
  id: number;
  status: string;
  progress: string;
  createdAt: number;
  likeCount: number;
  replyCount: number;
  siteUrl?: string | undefined;
  user: ActivityUser;
  media?: UserListMedia | undefined;
}

export type ActivityItem = TextActivityItem | ListActivityItem;

/** Activity feed scope: `all` = text + list updates (never private messages). */
export type ActivityTypeParam = "all" | "text" | "list";

export interface ThreadCategory {
  id: number;
  name: string;
}

export interface ThreadSummary {
  id: number;
  title: string;
  replyCount: number;
  viewCount: number;
  likeCount: number;
  isSticky: boolean;
  isLocked: boolean;
  repliedAt?: number | undefined;
  createdAt?: number | undefined;
  updatedAt?: number | undefined;
  siteUrl?: string | undefined;
  user: ActivityUser;
  categories: ThreadCategory[];
  mediaCategories: UserListMedia[];
}

export interface ThreadDetail extends ThreadSummary {
  body: string;
}

export interface ThreadCommentReply {
  id: number;
  comment: string;
  createdAt?: number | undefined;
  user: ActivityUser;
}

export interface ThreadCommentItem {
  id: number;
  comment: string;
  likeCount?: number | undefined;
  createdAt?: number | undefined;
  siteUrl?: string | undefined;
  user: ActivityUser;
  replies: ThreadCommentReply[];
}

/** One community recommendation pair: fans of `media` also like the recommendation. */
export interface RecommendationPair {
  id: number;
  rating: number;
  user?: ActivityUser | undefined;
  media: UserListMedia;
  mediaRecommendation: UserListMedia;
}

/** Sort modes for a per-title review listing; URL params stay lowercase. */
export type MediaReviewSort = "rating" | "newest" | "score";

export interface CharacterProfile {
  id: number;
  name: {
    full: string;
    native?: string | undefined;
    alternative?: string[] | undefined;
  };
  image: { large?: string | undefined; medium?: string | undefined };
  description?: string | undefined;
  gender?: string | undefined;
  dateOfBirth?: FuzzyDate | undefined;
  age?: string | undefined;
  bloodType?: string | undefined;
  height?: HeightInfo | undefined;
  favourites?: number | undefined;
  siteUrl?: string | undefined;
  appearances: CharacterRoleEdge[];
}

export interface StudioMediaEdge {
  isMainStudio: boolean;
  node: EntityMedia;
}

export interface StudioProfile {
  id: number;
  name: string;
  isAnimationStudio: boolean;
  favourites?: number | undefined;
  siteUrl?: string | undefined;
  productions: StudioMediaEdge[];
  productionPageInfo: PageInfo;
}

export type AnimeCollection =
  | "trending"
  | "popular"
  | "top100"
  | "upcoming"
  | "alltimepopular"
  | "seasonal";

/** Manga has no seasons; `newest` replaces the anime-only all-time/seasonal pair. */
export type MangaCollection = "trending" | "popular" | "top100" | "upcoming" | "newest";

export type BrowseCollection = AnimeCollection | MangaCollection;

export interface AnimeFilters {
  genre?: string[] | undefined;
  tag?: string[] | undefined;
  genreExclude?: string[] | undefined;
  tagExclude?: string[] | undefined;
  format?: MediaFormat[] | undefined;
  status?: MediaStatus[] | undefined;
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

export interface SearchPerson {
  id: number;
  name: { full: string; native?: string | undefined };
  image: { medium?: string | undefined; large?: string | undefined };
  favourites?: number | undefined;
}

export interface SearchStudio {
  id: number;
  name: string;
  isAnimationStudio: boolean;
  favourites?: number | undefined;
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
