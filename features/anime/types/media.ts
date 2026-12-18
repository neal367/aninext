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

/** Lean airing row used by the iCalendar feed: identity and title only. */
export interface AiringCalendarItem {
  episode: number;
  airingAt: number;
  media?: { id: number; title: MediaTitle; genres?: string[] | undefined } | undefined;
}

/** A schedule row whose media passed the null/adult-content filters. */
export type VisibleAiringSchedule = AiringScheduleNode & {
  media: NonNullable<AiringScheduleNode["media"]>;
};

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

export interface AiringProgressionPoint {
  episode: number;
  score: number;
}

export interface MediaStats {
  scoreDistribution: ScoreDistribution[];
  statusDistribution: StatusDistribution[];
  /** Average score after each episode; empty for manga and unreleased titles. */
  airingProgression: AiringProgressionPoint[];
}

export interface FuzzyDate {
  year?: number | undefined;
  month?: number | undefined;
  day?: number | undefined;
}
