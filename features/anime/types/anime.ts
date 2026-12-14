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

export type MediaFormat = "TV" | "TV_SHORT" | "MOVIE" | "SPECIAL" | "OVA" | "ONA" | "MUSIC";

export type MediaStatus = "FINISHED" | "RELEASING" | "NOT_YET_RELEASED" | "CANCELLED" | "HIATUS";

export type MediaSeason = "WINTER" | "SPRING" | "SUMMER" | "FALL";

export type MediaCountry = "JP" | "KR" | "CN" | "TW";

export type MediaSort = "TRENDING_DESC" | "POPULARITY_DESC" | "SCORE_DESC";

export interface Media {
  id: number;
  idMal?: number | undefined;
  title: MediaTitle;
  coverImage: MediaCoverImage;
  bannerImage?: string | undefined;
  description?: string | undefined;
  format?: MediaFormat | undefined;
  status?: MediaStatus | undefined;
  episodes?: number | undefined;
  duration?: number | undefined;
  season?: MediaSeason | undefined;
  seasonYear?: number | undefined;
  genres: string[];
  averageScore?: number | undefined;
  meanScore?: number | undefined;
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

export interface CharacterEdge {
  role: string;
  voiceActors: {
    id: number;
    name: { full: string };
    image: { medium: string };
  }[];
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
  node: (Pick<Media, "id" | "title" | "coverImage"> & { relationType?: string | undefined }) | null;
}

export interface RecommendationNode {
  /** AniList returns null when the recommended entry was removed or hidden. */
  mediaRecommendation: Media | null;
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

export type AnimeCollection =
  | "trending"
  | "popular"
  | "top100"
  | "upcoming"
  | "alltimepopular"
  | "seasonal";

export interface AnimeFilters {
  genre?: string[] | undefined;
  format?: MediaFormat[] | undefined;
  status?: MediaStatus[] | undefined;
  season?: MediaSeason | undefined;
  year?: number | undefined;
  country?: MediaCountry | undefined;
  search?: string | undefined;
  isAdult?: boolean | undefined;
}
