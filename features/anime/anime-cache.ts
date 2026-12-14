import type { BrowseCollection, MediaListStatus, MediaReviewSort, MediaType } from "./types/anime";

/**
 * The one place cache-tag strings are built.
 *
 * Tags are the invalidation contract for every `"use cache: remote"` read in
 * `anime-queries.ts`. Keeping the strings here means a tag can be added or
 * renamed once instead of being re-spelled at each call site, and it is what
 * lets the read-only app stay invalidatable if a write path ever arrives.
 *
 * The strings themselves are pinned by `tests/anime-cache.test.ts` — changing
 * one is a cache-contract change, not a refactor.
 */
export const ANIME_CACHE = {
  /** Root tag: invalidating it drops every anime read at once. */
  all: "anime",
  /** Every page of a collection, regardless of filters. */
  browse: (collection: BrowseCollection, mediaType: MediaType = "ANIME") =>
    `anime:browse:${mediaType === "MANGA" ? "manga:" : ""}${collection}` as const,
  /** One collection + filter combination, across all of its pages. */
  browseCollection: (collection: BrowseCollection, hash: string, mediaType: MediaType = "ANIME") =>
    `anime:browse:${mediaType === "MANGA" ? "manga:" : ""}${collection}:${hash}` as const,
  /** The homepage feed shared by every home section. */
  homeFeed: "anime:home:feed",
  /** The full AniList tag vocabulary used by the filter picker. */
  tags: "anime:tags",
  /** Streaming/info external-link sources for the provider filter. */
  externalSources: "anime:external-sources",
  /** One genre landing page with anime + manga picks. */
  genre: (genre: string) => `anime:genre:${genre.toLowerCase()}` as const,
  /** One country landing page with anime + manga picks. */
  country: (code: string) => `anime:country:${code.toLowerCase()}` as const,
  /** One format landing page with anime + manga picks. */
  formatLanding: (format: string) => `anime:format:${format.toLowerCase()}` as const,
  /** One source-material landing page with anime + manga picks. */
  sourceLanding: (source: string) => `anime:source:${source.toLowerCase()}` as const,
  /** One page of community recommendation pairs, optionally anchored to a title. */
  recommendations: (mediaId: number | null, page: number) =>
    `anime:recommendations:${mediaId ?? "top"}:${page}` as const,
  /** Every global search entry, invalidated as one unit. */
  search: "anime:search",
  /** One typed/advanced search page. */
  searchQuery: (hash: string) => `anime:search:${hash}` as const,
  /** One page of the global review index. */
  reviewsIndex: (page: number) => `anime:reviews:index:${page}` as const,
  /** One page of the activity feed for a scope + type. */
  activityFeed: (scope: string, type: string, page: number) =>
    `anime:activity:${scope}:${type}:${page}` as const,
  /** One page of the forum thread index under one sort. */
  threads: (sort: string, page: number) => `anime:threads:${sort}:${page}` as const,
  /** One forum thread body. */
  thread: (id: number) => `anime:thread:${id}` as const,
  /** One page of comments on one forum thread. */
  threadComments: (id: number, page: number) => `anime:thread:${id}:comments:${page}` as const,
  /** One full review body. */
  review: (id: number) => `anime:review:${id}` as const,
  /** One page of reviews for a single title under one sort. */
  mediaReviews: (id: number, page: number, sort: MediaReviewSort) =>
    `anime:reviews:media:${id}:${sort}:${page}` as const,
  /** One page of a title's full character connection. */
  mediaCast: (id: number, page: number) => `anime:cast:${id}:${page}` as const,
  /** Full streaming-episode list and upcoming schedule for one anime. */
  mediaEpisodes: (id: number) => `anime:episodes:${id}` as const,
  /** One season's ranking set. */
  rankings: (season: string, year: number, mediaType: MediaType = "ANIME") =>
    mediaType === "MANGA"
      ? (`anime:rankings:manga:${season}:${year}` as const)
      : (`anime:rankings:${season}:${year}` as const),
  /** One release-year landing page with anime + manga picks. */
  yearLanding: (year: number) => `anime:year:${year}` as const,
  /** One decade landing page with anime + manga picks. */
  decadeLanding: (decade: number) => `anime:decade:${decade}` as const,
  /** Today's AniList birthdays. */
  birthdays: "anime:birthdays",
  /** One page of the most-favourited characters or staff. */
  popularPeople: (kind: "characters" | "staff" | "studios", page: number) =>
    `anime:people:popular:${kind}:${page}` as const,
  /** One title's complete relation graph for the franchise timeline. */
  franchise: (id: number) => `anime:franchise:${id}` as const,
  /** One public AniList user profile. */
  user: (name: string) => `anime:user:${name.toLowerCase()}` as const,
  /** Status and release-year aggregates for one public profile. */
  userInsights: (name: string) => `anime:user:${name.toLowerCase()}:insights` as const,
  /** One page of a user's public list for a type + status. */
  userList: (name: string, type: MediaType, status: MediaListStatus, page: number) =>
    `anime:user:${name.toLowerCase()}:list:${type}:${status}:${page}` as const,
  /** `User.stats` favoured aggregates and activity history for one profile. */
  userStats: (name: string) => `anime:user:${name.toLowerCase()}:stats` as const,
  /** Custom (non-status) public lists for one type. */
  userCustomLists: (name: string, type: MediaType) =>
    `anime:user:${name.toLowerCase()}:custom:${type}` as const,
  /** One page of a user's favourites across all five groups. */
  userFavouritesPage: (name: string, page: number) =>
    `anime:user:${name.toLowerCase()}:favourites:${page}` as const,
  detail: (id: number) => `anime:detail:${id}` as const,
  characters: (id: number) => `anime:characters:${id}` as const,
  staff: (id: number) => `anime:staff:${id}` as const,
  staffProfile: (id: number) => `anime:staff:profile:${id}` as const,
  characterProfile: (id: number) => `anime:character:${id}` as const,
  studioProfile: (id: number) => `anime:studio:${id}` as const,
  /** One page of a studio catalog for a sort + credits mode. */
  studioMedia: (id: number, sort: string, page: number, all: boolean) =>
    `anime:studio:${id}:media:${sort}:${page}:${all ? "all" : "main"}` as const,
  subSection: (
    id: number,
    section: "relations" | "recs" | "airing" | "tags" | "stats" | "reviews",
  ) => `anime:sub:${id}:${section}` as const,
  /** Raw week fetch used to derive the per-day counts. */
  airingWeekItems: (windowStart: number) =>
    `anime:airing:day:week:${windowStart}:${windowStart}` as const,
  /** Complete day fetch used when the week cap is reached. */
  airingDayItems: (windowStart: number) => `anime:airing:day:full:${windowStart}` as const,
  /** Offset-derived per-day slice of that week. */
  airingWeek: (day: string, offsetMinutes: number) =>
    `anime:airing:day:week:${day}:${offsetMinutes}` as const,
} as const;
