import "server-only";
import { cacheTag, cacheLife } from "next/cache";

import { anilistFetch } from "@/lib/anilist";
import { AniListError } from "@/lib/anilist-errors";
import {
  addDays,
  calendarDayFromEpoch,
  calendarDayFromEpochLocal,
  normalizeOffset,
} from "@/lib/date";

import { ANIME_CACHE } from "./anime-cache";
import { getAiringDayBounds } from "./lib/airing";
import { downsampleProgression } from "./lib/airing-progression";
import { compact, compactEdges, compactRecommendations } from "./lib/anime-nodes";
import {
  airingDayResponseSchema,
  advancedMediaSearchResponseSchema,
  advancedPeopleSearchResponseSchema,
  advancedStudioSearchResponseSchema,
  advancedUserSearchResponseSchema,
  animeCalendarResponseSchema,
  animePageBatchResponseSchema,
  birthdaysResponseSchema,
  browseByCharacterResponseSchema,
  browseByStudioResponseSchema,
  browseResponseSchema,
  characterProfileResponseSchema,
  countryLandingResponseSchema,
  externalLinkSourcesResponseSchema,
  formatLandingResponseSchema,
  franchiseResponseSchema,
  genreLandingResponseSchema,
  activityFeedResponseSchema,
  homeFeedResponseSchema,
  globalSearchResponseSchema,
  mangaPageBatchResponseSchema,
  mediaCastResponseSchema,
  mediaEpisodesResponseSchema,
  mediaListCollectionResponseSchema,
  mediaReviewsResponseSchema,
  parseAniList,
  popularCharactersResponseSchema,
  popularStaffResponseSchema,
  popularStudiosResponseSchema,
  recommendationsResponseSchema,
  sourceLandingResponseSchema,
  reviewResponseSchema,
  reviewsIndexResponseSchema,
  seasonRankingsResponseSchema,
  sitemapIdsResponseSchema,
  threadDetailResponseSchema,
  threadsResponseSchema,
  staffProfileResponseSchema,
  studioProfileResponseSchema,
  tagCollectionResponseSchema,
  userFavouritesPageResponseSchema,
  userInsightsResponseSchema,
  userListResponseSchema,
  userProfileResponseSchema,
  userStatsInsightsResponseSchema,
} from "./lib/anime-schemas";
import { getCollectionConfig } from "./lib/collection-config";
import { buildFilterHash, formatsForMediaType } from "./lib/filter-core";
import { MAX_SEARCH_CHARS } from "./lib/filter-limits";
import { compareFranchiseNodes, type FranchiseEntry } from "./lib/franchise";
import { stripHtml } from "./lib/media-helpers";
import { seasonDateBounds, shiftSeason } from "./lib/season";
import { studioSortToApi } from "./lib/studio";

import type { SearchParamsState } from "./lib/advanced-search";
import type { StudioParams } from "./lib/studio";
import type {
  ActivityItem,
  ActivityTypeParam,
  AiringScheduleNode,
  AdvancedSearchResult,
  AnimeFilters,
  BrowseCollection,
  CharacterEdge,
  CharacterProfile,
  EntityMedia,
  ExternalLinkSourceOption,
  GlobalSearchResults,
  Media,
  MediaCountry,
  MediaFormat,
  MediaListSort,
  MediaListStatus,
  MediaReviewSort,
  MediaSeason,
  MediaSource,
  MediaType,
  RecommendationNode,
  RecommendationPair,
  RelationEdge,
  Review,
  SearchPerson,
  SearchStudio,
  StaffEdge,
  ThreadCommentItem,
  ThreadDetail,
  ThreadSummary,
  UserListGroup,
  StaffProfile,
  StudioProfile,
  TagOption,
  UserInsights,
  UserListPage,
  UserProfile,
  UserStatsInsights,
} from "./types/anime";

const MEDIA_SUMMARY_FIELDS = `
  id
  type
  title { romaji english userPreferred }
  coverImage { extraLarge large medium color }
  bannerImage
  averageScore
  popularity
  format
  episodes
  chapters
  volumes
  status
  season
  seasonYear
  startDate { year month day }
  genres
`;

const MEDIA_CARD_FIELDS = `
  ${MEDIA_SUMMARY_FIELDS}
  description(asHtml: true)
  studios(isMain: true) { nodes { id name } }
`;

// Grid cards clamp the synopsis to three lines (~220 characters), so the full
// multi-KB description only inflates the cache entry and the RSC payload.
const CARD_SYNOPSIS_CHARS = 220;

function trimCardMedia(media: Media): Media {
  const description = stripHtml(media.description);
  if (!description || description.length <= CARD_SYNOPSIS_CHARS) return media;
  return { ...media, description: `${description.slice(0, CARD_SYNOPSIS_CHARS).trimEnd()}…` };
}

// `Page.media` can carry nulls for entries AniList removed mid-crawl.
function trimCardList(items: ReadonlyArray<Media | null | undefined> | null | undefined): Media[] {
  return compact(items).map(trimCardMedia);
}

// The hero clamps the synopsis to three lines, but CSS clamping still ships the
// whole string in the markup and in the RSC payload. A few long-running shows
// carry multi-kilobyte descriptions, so the visible part is all we send.
const HERO_SYNOPSIS_CHARS = 600;

function trimHeroDescription(description: string | undefined): string | undefined {
  const plain = stripHtml(description);
  if (!plain || plain.length <= HERO_SYNOPSIS_CHARS) return plain;
  return `${plain.slice(0, HERO_SYNOPSIS_CHARS).trimEnd()}…`;
}

function withProgressionLimit(media: Media): Media {
  if (!media.stats?.airingProgression?.length) return media;
  return {
    ...media,
    stats: {
      ...media.stats,
      airingProgression: downsampleProgression(media.stats.airingProgression),
    },
  };
}

function withEpisodeLimit(media: Media): Media {
  const episodes = media.streamingEpisodes;
  const limited =
    episodes && episodes.length > STREAMING_EPISODE_LIMIT
      ? { ...media, streamingEpisodes: episodes.slice(0, STREAMING_EPISODE_LIMIT) }
      : media;
  return { ...limited, description: trimHeroDescription(limited.description) };
}

// The episode panel is a 420px scroll area; a long-running series ships around
// 1k rows (~21 KB) that nobody scrolls to. Every row is rendered twice — once
// as markup, once in the RSC payload — so the cap is per-response weight, not
// just payload size.
const STREAMING_EPISODE_LIMIT = 8;
// Related titles: One Piece lists 65. The rail scrolls, so twelve covers carry
// the same information at a fraction of the bytes.
const RELATIONS_LIMIT = 6;

// Slim fragment for airing schedules: timeline/now/home sections render only
// identity, artwork, progress inputs, and streaming links — never description,
// studios, or scores. Used × up to 300 schedules per week fetch, so every
// dropped field multiplies. Includes duration (MEDIA_CARD_FIELDS lacks it,
// which is why the timeline's "· Xm" span never rendered for airing rows).
const AIRING_MEDIA_FIELDS = `
  id
  title { romaji english userPreferred }
  coverImage { extraLarge large medium color }
  bannerImage
  format
  episodes
  duration
  genres
`;

const BROWSE_BY_STUDIO_QUERY = `
  query BrowseByStudio($id: Int, $page: Int, $perPage: Int, $sort: [MediaSort]) {
    Studio(id: $id) {
      id
      name
      media(sort: $sort, page: $page, perPage: $perPage) {
        pageInfo { hasNextPage total }
        nodes { ${MEDIA_CARD_FIELDS} }
      }
    }
  }
`;

const BROWSE_BY_CHARACTER_QUERY = `
  query BrowseByCharacter($id: Int, $type: MediaType, $page: Int, $perPage: Int, $sort: [MediaSort]) {
    Character(id: $id) {
      id
      name { full }
      media(type: $type, sort: $sort, page: $page, perPage: $perPage) {
        pageInfo { hasNextPage total }
        nodes { ${MEDIA_CARD_FIELDS} }
      }
    }
  }
`;

const BROWSE_QUERY = `
  query BrowseCollection(
    $type: MediaType, $page: Int, $perPage: Int, $sort: [MediaSort], $season: MediaSeason, $seasonYear: Int,
    $status: MediaStatus, $statusIn: [MediaStatus], $formatIn: [MediaFormat],
    $genreIn: [String], $tagIn: [String], $country: CountryCode, $search: String, $isAdult: Boolean,
    $genreNotIn: [String], $tagNotIn: [String],
    $averageScoreGreater: Int, $popularityGreater: Int, $episodesGreater: Int, $episodesLesser: Int,
    $averageScoreLesser: Int, $popularityLesser: Int, $chaptersGreater: Int, $chaptersLesser: Int,
    $sourceIn: [MediaSource], $minimumTagRank: Int, $licensedByIdIn: [Int],
    $startDateGreater: FuzzyDateInt, $startDateLesser: FuzzyDateInt
  ) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { hasNextPage total }
      media(
        type: $type
        sort: $sort
        season: $season
        seasonYear: $seasonYear
        status: $status
        status_in: $statusIn
        format_in: $formatIn
        genre_in: $genreIn
        tag_in: $tagIn
        genre_not_in: $genreNotIn
        tag_not_in: $tagNotIn
        countryOfOrigin: $country
        search: $search
        isAdult: $isAdult
        averageScore_greater: $averageScoreGreater
        popularity_greater: $popularityGreater
        episodes_greater: $episodesGreater
        episodes_lesser: $episodesLesser
        averageScore_lesser: $averageScoreLesser
        popularity_lesser: $popularityLesser
        chapters_greater: $chaptersGreater
        chapters_lesser: $chaptersLesser
        source_in: $sourceIn
        minimumTagRank: $minimumTagRank
        licensedById_in: $licensedByIdIn
        startDate_greater: $startDateGreater
        startDate_lesser: $startDateLesser
      ) {
        ${MEDIA_CARD_FIELDS}
      }
    }
  }
`;

export async function getBrowseCollection(
  collection: BrowseCollection,
  filters: AnimeFilters,
  page: number,
  perPage = 25,
  currentSeason?: { season: MediaSeason; seasonYear: number },
  mediaType: MediaType = "ANIME",
) {
  "use cache: remote";
  const hash = buildFilterHash(filters);
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.browse(collection, mediaType),
    ANIME_CACHE.browseCollection(collection, hash, mediaType),
  );

  const config = getCollectionConfig(collection, currentSeason, mediaType);
  cacheLife(config.cacheLife as Parameters<typeof cacheLife>[0]);

  // Entity catalog mode (ARCH §3.22): `Media` has no studio/character filter
  // arg, so these browse through the entity's media connection instead. The
  // connection cannot combine with genre/format/search/etc — only sort
  // carries over — so the sidebar disables the other sections in this mode.
  // Character wins when both ids are present: its connection filters by type
  // server-side, while Studio.media mixes anime and manga.
  const entitySort = filters.sort ? [filters.sort] : config.sort;
  if (filters.characterId !== undefined) {
    try {
      const data = await anilistFetch<unknown>(BROWSE_BY_CHARACTER_QUERY, {
        id: filters.characterId,
        type: mediaType,
        page,
        perPage,
        sort: entitySort,
      });
      const parsed = parseAniList(browseByCharacterResponseSchema, data);
      return {
        items: parsed.Character ? trimCardList(parsed.Character.media.nodes) : [],
        pageInfo: parsed.Character?.media.pageInfo ?? { total: 0, hasNextPage: false },
      };
    } catch (error) {
      // Unknown ids 404 at the root field; render the empty state, not a crash.
      if (error instanceof AniListError && error.status === 404) {
        return { items: [], pageInfo: { total: 0, hasNextPage: false } };
      }
      throw error;
    }
  }
  if (filters.studioId !== undefined) {
    try {
      const data = await anilistFetch<unknown>(BROWSE_BY_STUDIO_QUERY, {
        id: filters.studioId,
        page,
        perPage,
        sort: entitySort,
      });
      const parsed = parseAniList(browseByStudioResponseSchema, data);
      const studio = parsed.Studio;
      return {
        // Studio.media has no type arg; drop the other media type here (the
        // same post-filter the studio profile applies to its credits).
        items: studio
          ? trimCardList(studio.media.nodes).filter((media) => media.type === mediaType)
          : [],
        pageInfo: studio?.media.pageInfo ?? { total: 0, hasNextPage: false },
      };
    } catch (error) {
      if (error instanceof AniListError && error.status === 404) {
        return { items: [], pageInfo: { total: 0, hasNextPage: false } };
      }
      throw error;
    }
  }

  const variables: Record<string, unknown> = {
    type: mediaType,
    page,
    perPage,
    sort: filters.sort ? [filters.sort] : config.sort,
    isAdult: filters.isAdult ?? false,
  };

  if (config.status && !filters.status?.length) variables["status"] = config.status;

  if (mediaType === "ANIME") {
    if (config.season) variables["season"] = config.season;
    if (config.seasonYear) variables["seasonYear"] = config.seasonYear;
    if (filters.season) variables["season"] = filters.season;
    if (filters.year) variables["seasonYear"] = filters.year;
  }

  if (filters.genre?.length) variables["genreIn"] = filters.genre;
  if (filters.tag?.length) variables["tagIn"] = filters.tag;
  if (filters.genreExclude?.length) variables["genreNotIn"] = filters.genreExclude;
  if (filters.tagExclude?.length) variables["tagNotIn"] = filters.tagExclude;
  if (filters.format?.length) {
    const allowed = new Set(formatsForMediaType(mediaType));
    const formats = filters.format.filter((format) => allowed.has(format));
    if (formats.length) variables["formatIn"] = formats;
  }
  if (filters.status?.length) variables["statusIn"] = filters.status;
  if (filters.country) variables["country"] = filters.country;
  if (filters.search) variables["search"] = filters.search;
  if (filters.score !== undefined)
    variables["averageScoreGreater"] = Math.max(0, filters.score - 1);
  if (filters.popularity !== undefined) {
    variables["popularityGreater"] = Math.max(0, filters.popularity - 1);
  }
  // Lesser bounds are exclusive upstream, so shift by one for inclusive maxes
  // (the mirror of the greater-bound adjustment above).
  if (filters.scoreMax !== undefined) variables["averageScoreLesser"] = filters.scoreMax + 1;
  if (filters.popularityMax !== undefined)
    variables["popularityLesser"] = filters.popularityMax + 1;
  if (mediaType === "ANIME") {
    if (filters.length === "short") variables["episodesLesser"] = 13;
    else if (filters.length === "medium") {
      variables["episodesGreater"] = 12;
      variables["episodesLesser"] = 25;
    } else if (filters.length === "long") {
      variables["episodesGreater"] = 24;
      variables["episodesLesser"] = 50;
    } else if (filters.length === "very-long") {
      variables["episodesGreater"] = 49;
    }
  } else {
    // Manga length buckets measure chapters, same thresholds (previously the
    // parsed length was silently dropped for manga).
    if (filters.length === "short") variables["chaptersLesser"] = 13;
    else if (filters.length === "medium") {
      variables["chaptersGreater"] = 12;
      variables["chaptersLesser"] = 25;
    } else if (filters.length === "long") {
      variables["chaptersGreater"] = 24;
      variables["chaptersLesser"] = 50;
    } else if (filters.length === "very-long") {
      variables["chaptersGreater"] = 49;
    }
  }
  if (filters.sources?.length) variables["sourceIn"] = filters.sources;
  if (filters.tag?.length && filters.tagRank !== undefined)
    variables["minimumTagRank"] = filters.tagRank;
  if (filters.provider !== undefined) variables["licensedByIdIn"] = [filters.provider];
  if (filters.decade !== undefined) {
    variables["startDateGreater"] = (filters.decade - 1) * 10_000 + 1231;
    variables["startDateLesser"] = (filters.decade + 10) * 10_000 + 101;
  }
  if (mediaType === "MANGA" && filters.year) {
    variables["startDateGreater"] = (filters.year - 1) * 10_000 + 1231;
    variables["startDateLesser"] = (filters.year + 1) * 10_000 + 101;
  }

  const data = await anilistFetch<unknown>(BROWSE_QUERY, variables);
  const parsed = parseAniList(browseResponseSchema, data);

  return {
    items: trimCardList(parsed.Page.media),
    pageInfo: parsed.Page.pageInfo,
  };
}

// The sitemap only needs ids. Reusing the card query here fetched 50 full
// descriptions + studio lists per collection, which AniList regularly failed
// to answer inside the build's request budget.
const SITEMAP_IDS_QUERY = `
  query SitemapIds($type: MediaType, $page: Int, $perPage: Int, $sort: [MediaSort], $status: MediaStatus) {
    Page(page: $page, perPage: $perPage) {
      media(type: $type, sort: $sort, status: $status, isAdult: false) {
        id
      }
    }
  }
`;

export async function getSitemapIds(
  collection: BrowseCollection,
  page: number,
  perPage = 50,
  mediaType: MediaType = "ANIME",
): Promise<number[]> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.browse(collection, mediaType));
  const config = getCollectionConfig(collection, undefined, mediaType);
  cacheLife(config.cacheLife as Parameters<typeof cacheLife>[0]);

  const data = await anilistFetch<unknown>(SITEMAP_IDS_QUERY, {
    type: mediaType,
    page,
    perPage,
    sort: config.sort,
    status: config.status,
  });
  const parsed = parseAniList(sitemapIdsResponseSchema, data);

  return parsed.Page.media.map((media) => media.id);
}

const TAG_COLLECTION_QUERY = `
  query TagCollection {
    MediaTagCollection {
      name
      category
      isAdult
    }
  }
`;

/**
 * The tag vocabulary is shared by every browse page, so it is cached as one
 * entry and filtered in the client picker. Adult tags stay out of the picker;
 * the dedicated content filter still covers adult media.
 */
export async function getTagCollection(): Promise<TagOption[]> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.tags);
  cacheLife("static");

  const data = await anilistFetch<unknown>(TAG_COLLECTION_QUERY, {});
  const parsed = parseAniList(tagCollectionResponseSchema, data);

  return parsed.MediaTagCollection.filter((tag) => !tag.isAdult)
    .map((tag) => ({ name: tag.name, category: tag.category }))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}

const EXTERNAL_LINK_SOURCES_QUERY = `
  query ExternalLinkSources {
    ExternalLinkSourceCollection {
      id
      site
      type
    }
  }
`;

/**
 * Streaming providers for the licensed-by filter. The full collection mixes
 * INFO sources (official sites, databases); only STREAMING entries are
 * meaningful as a where-to-watch filter. Cached static like the tag list.
 */
export async function getExternalLinkSources(): Promise<ExternalLinkSourceOption[]> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.externalSources);
  cacheLife("static");

  const data = await anilistFetch<unknown>(EXTERNAL_LINK_SOURCES_QUERY, {});
  const parsed = parseAniList(externalLinkSourcesResponseSchema, data);

  return parsed.ExternalLinkSourceCollection.filter((source) => source.type === "STREAMING")
    .map((source) => ({ id: source.id, site: source.site }))
    .sort((a, b) => a.site.localeCompare(b.site, "en"));
}

const GENRE_LANDING_QUERY = `
  query GenreLanding($genre: String) {
    anime: Page(page: 1, perPage: 12) {
      media(type: ANIME, genre_in: [$genre], sort: [SCORE_DESC], isAdult: false) {
        ${MEDIA_CARD_FIELDS}
      }
    }
    manga: Page(page: 1, perPage: 12) {
      media(type: MANGA, genre_in: [$genre], sort: [SCORE_DESC], isAdult: false) {
        ${MEDIA_CARD_FIELDS}
      }
    }
  }
`;

export interface GenreLanding {
  genre: string;
  anime: Media[];
  manga: Media[];
}

export async function getGenreLanding(genre: string): Promise<GenreLanding> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.genre(genre));
  cacheLife("home");

  const data = await anilistFetch<unknown>(GENRE_LANDING_QUERY, { genre });
  const parsed = parseAniList(genreLandingResponseSchema, data);

  return {
    genre,
    anime: trimCardList(parsed.anime.media),
    manga: trimCardList(parsed.manga.media),
  };
}

const LANDING_MEDIA_FIELDS = MEDIA_CARD_FIELDS;

export interface FacetLanding {
  anime: Media[];
  manga: Media[];
}

const COUNTRY_LANDING_QUERY = `
  query CountryLanding($country: CountryCode) {
    anime: Page(page: 1, perPage: 12) {
      media(type: ANIME, countryOfOrigin: $country, sort: [SCORE_DESC], isAdult: false) {
        ${LANDING_MEDIA_FIELDS}
      }
    }
    manga: Page(page: 1, perPage: 12) {
      media(type: MANGA, countryOfOrigin: $country, sort: [SCORE_DESC], isAdult: false) {
        ${LANDING_MEDIA_FIELDS}
      }
    }
  }
`;

export async function getCountryLanding(country: MediaCountry): Promise<FacetLanding> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.country(country));
  cacheLife("home");

  const data = await anilistFetch<unknown>(COUNTRY_LANDING_QUERY, { country });
  const parsed = parseAniList(countryLandingResponseSchema, data);
  return { anime: trimCardList(parsed.anime.media), manga: trimCardList(parsed.manga.media) };
}

const FORMAT_LANDING_QUERY = `
  query FormatLanding($format: MediaFormat) {
    anime: Page(page: 1, perPage: 12) {
      media(type: ANIME, format_in: [$format], sort: [SCORE_DESC], isAdult: false) {
        ${LANDING_MEDIA_FIELDS}
      }
    }
    manga: Page(page: 1, perPage: 12) {
      media(type: MANGA, format_in: [$format], sort: [SCORE_DESC], isAdult: false) {
        ${LANDING_MEDIA_FIELDS}
      }
    }
  }
`;

export async function getFormatLanding(format: MediaFormat): Promise<FacetLanding> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.formatLanding(format));
  cacheLife("home");

  const data = await anilistFetch<unknown>(FORMAT_LANDING_QUERY, { format });
  const parsed = parseAniList(formatLandingResponseSchema, data);
  return { anime: trimCardList(parsed.anime.media), manga: trimCardList(parsed.manga.media) };
}

const SOURCE_LANDING_QUERY = `
  query SourceLanding($source: MediaSource) {
    anime: Page(page: 1, perPage: 12) {
      media(type: ANIME, source_in: [$source], sort: [SCORE_DESC], isAdult: false) {
        ${LANDING_MEDIA_FIELDS}
      }
    }
    manga: Page(page: 1, perPage: 12) {
      media(type: MANGA, source_in: [$source], sort: [SCORE_DESC], isAdult: false) {
        ${LANDING_MEDIA_FIELDS}
      }
    }
  }
`;

export async function getSourceLanding(source: MediaSource): Promise<FacetLanding> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.sourceLanding(source));
  cacheLife("home");

  const data = await anilistFetch<unknown>(SOURCE_LANDING_QUERY, { source });
  const parsed = parseAniList(sourceLandingResponseSchema, data);
  return { anime: trimCardList(parsed.anime.media), manga: trimCardList(parsed.manga.media) };
}

const DATE_WINDOW_LANDING_QUERY = `
  query DateWindowLanding($greater: FuzzyDateInt, $lesser: FuzzyDateInt) {
    anime: Page(page: 1, perPage: 12) {
      media(type: ANIME, startDate_greater: $greater, startDate_lesser: $lesser, sort: [SCORE_DESC], isAdult: false) {
        ${LANDING_MEDIA_FIELDS}
      }
    }
    manga: Page(page: 1, perPage: 12) {
      media(type: MANGA, startDate_greater: $greater, startDate_lesser: $lesser, sort: [SCORE_DESC], isAdult: false) {
        ${LANDING_MEDIA_FIELDS}
      }
    }
  }
`;

async function getDateWindowLanding(greater: number, lesser: number): Promise<FacetLanding> {
  const data = await anilistFetch<unknown>(DATE_WINDOW_LANDING_QUERY, { greater, lesser });
  const parsed = parseAniList(formatLandingResponseSchema, data);
  return { anime: trimCardList(parsed.anime.media), manga: trimCardList(parsed.manga.media) };
}

/** Top titles that started in one calendar year. */
export async function getYearLanding(year: number): Promise<FacetLanding> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.yearLanding(year));
  cacheLife("static");
  return getDateWindowLanding((year - 1) * 10_000 + 1231, (year + 1) * 10_000 + 101);
}

/** Top titles that started in one decade (bounds mirror the browse filter). */
export async function getDecadeLanding(decade: number): Promise<FacetLanding> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.decadeLanding(decade));
  cacheLife("static");
  return getDateWindowLanding((decade - 1) * 10_000 + 1231, (decade + 10) * 10_000 + 101);
}

const RECOMMENDATIONS_QUERY = `
  query Recommendations($page: Int, $mediaId: Int) {
    Page(page: $page, perPage: 24) {
      pageInfo { total hasNextPage }
      recommendations(mediaId: $mediaId, sort: [RATING_DESC]) {
        id
        rating
        user { id name avatar { medium } }
        media {
          id type title { romaji english userPreferred } coverImage { large medium color }
          format status episodes chapters volumes averageScore
        }
        mediaRecommendation {
          id type title { romaji english userPreferred } coverImage { large medium color }
          format status episodes chapters volumes averageScore
        }
      }
    }
  }
`;

/**
 * Community recommendation pairs by rating. With `mediaId`, only pairs
 * sourced from that title ("fans of X also like…"); without, the global top.
 */
export async function getRecommendations(
  mediaId: number | null,
  page = 1,
): Promise<{ items: RecommendationPair[]; pageInfo: { total: number; hasNextPage: boolean } }> {
  "use cache: remote";
  const currentPage = Number.isSafeInteger(page) && page > 0 ? page : 1;
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.recommendations(mediaId, currentPage),
    ...(mediaId !== null ? [ANIME_CACHE.detail(mediaId)] : []),
  );
  cacheLife("home");

  const variables: Record<string, unknown> = { page: currentPage };
  if (mediaId !== null) variables["mediaId"] = mediaId;
  const data = await anilistFetch<unknown>(RECOMMENDATIONS_QUERY, variables);
  const parsed = parseAniList(recommendationsResponseSchema, data);

  return { items: parsed.Page.recommendations, pageInfo: parsed.Page.pageInfo };
}

const SEARCH_USER_FIELDS = `
  id
  name
  avatar { medium large }
  statistics {
    anime { count minutesWatched }
    manga { count chaptersRead }
  }
`;

const GLOBAL_SEARCH_QUERY = `  query GlobalSearch($search: String) {
    anime: Page(page: 1, perPage: 12) {
      media(type: ANIME, search: $search, isAdult: false) {
        ${MEDIA_SUMMARY_FIELDS}
      }
    }
    manga: Page(page: 1, perPage: 12) {
      media(type: MANGA, search: $search, isAdult: false) {
        ${MEDIA_SUMMARY_FIELDS}
      }
    }
    characters: Page(page: 1, perPage: 12) {
      characters(search: $search) {
        id
        name { full }
        image { medium }
      }
    }
    staff: Page(page: 1, perPage: 12) {
      staff(search: $search) {
        id
        name { full }
        image { medium }
      }
    }
    studios: Page(page: 1, perPage: 12) {
      studios(search: $search) {
        id
        name
        isAnimationStudio
        favourites
      }
    }
    users: Page(page: 1, perPage: 12) {
      users(search: $search, sort: [SEARCH_MATCH]) {
        ${SEARCH_USER_FIELDS}
      }
    }
  }
`;

/** One cached request fans out to anime, characters, staff, and studios. */
export async function getGlobalSearch(query: string): Promise<GlobalSearchResults> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.search);
  cacheLife("home");

  const search = query.trim().slice(0, MAX_SEARCH_CHARS);
  if (!search) {
    return { anime: [], manga: [], characters: [], staff: [], studios: [], users: [] };
  }

  const data = await anilistFetch<unknown>(GLOBAL_SEARCH_QUERY, { search });
  const parsed = parseAniList(globalSearchResponseSchema, data);

  return {
    anime: trimCardList(parsed.anime.media),
    manga: trimCardList(parsed.manga.media),
    characters: compact(parsed.characters.characters),
    staff: compact(parsed.staff.staff),
    studios: compact(parsed.studios.studios),
    users: compact(parsed.users.users),
  };
}

const ADVANCED_MEDIA_SEARCH_QUERY = `
  query AdvancedMediaSearch(
    $type: MediaType, $search: String, $page: Int, $perPage: Int,
    $genreIn: [String], $year: Int, $scoreGreater: Int,
    $startDateGreater: FuzzyDateInt, $startDateLesser: FuzzyDateInt
  ) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total hasNextPage }
      media(
        type: $type
        search: $search
        sort: [SEARCH_MATCH]
        genre_in: $genreIn
        seasonYear: $year
        averageScore_greater: $scoreGreater
        startDate_greater: $startDateGreater
        startDate_lesser: $startDateLesser
        isAdult: false
      ) {
        ${MEDIA_CARD_FIELDS}
      }
    }
  }
`;

const ADVANCED_CHARACTER_SEARCH_QUERY = `
  query AdvancedCharacterSearch($search: String, $page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total hasNextPage }
      characters(search: $search) {
        id
        name { full native }
        image { medium large }
        favourites
      }
    }
  }
`;

const ADVANCED_STAFF_SEARCH_QUERY = `
  query AdvancedStaffSearch($search: String, $page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total hasNextPage }
      staff(search: $search) {
        id
        name { full native }
        image { medium large }
        favourites
      }
    }
  }
`;

const ADVANCED_USER_SEARCH_QUERY = `
  query AdvancedUserSearch($search: String, $page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total hasNextPage }
      users(search: $search, sort: [SEARCH_MATCH]) {
        ${SEARCH_USER_FIELDS}
      }
    }
  }
`;

const ADVANCED_STUDIO_SEARCH_QUERY = `
  query AdvancedStudioSearch($search: String, $page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total hasNextPage }
      studios(search: $search) {
        id
        name
        isAnimationStudio
        favourites
      }
    }
  }
`;

export async function getAdvancedSearch(params: SearchParamsState): Promise<AdvancedSearchResult> {
  "use cache: remote";
  if (params.type === "all") throw new Error("Advanced search requires a concrete type");

  const hash = [params.type, params.query, params.page, params.year, params.score, params.genre]
    .map((value) => (value === undefined ? "" : encodeURIComponent(String(value))))
    .join(":");
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.search, ANIME_CACHE.searchQuery(hash));
  cacheLife("home");

  if (params.type === "anime" || params.type === "manga") {
    const isManga = params.type === "manga";
    const data = await anilistFetch<unknown>(ADVANCED_MEDIA_SEARCH_QUERY, {
      type: isManga ? "MANGA" : "ANIME",
      search: params.query,
      page: params.page,
      perPage: 25,
      genreIn: params.genre ? [params.genre] : undefined,
      year: isManga ? undefined : params.year,
      scoreGreater: params.score !== undefined ? Math.max(0, params.score - 1) : undefined,
      startDateGreater:
        isManga && params.year !== undefined ? (params.year - 1) * 10_000 + 1231 : undefined,
      startDateLesser:
        isManga && params.year !== undefined ? (params.year + 1) * 10_000 + 101 : undefined,
    });
    const parsed = parseAniList(advancedMediaSearchResponseSchema, data);
    return {
      type: params.type,
      media: trimCardList(parsed.Page.media),
      pageInfo: parsed.Page.pageInfo,
    };
  }

  if (params.type === "characters" || params.type === "staff") {
    const query =
      params.type === "characters" ? ADVANCED_CHARACTER_SEARCH_QUERY : ADVANCED_STAFF_SEARCH_QUERY;
    const data = await anilistFetch<unknown>(query, {
      search: params.query,
      page: params.page,
      perPage: 24,
    });
    const parsed = parseAniList(advancedPeopleSearchResponseSchema, data);
    return {
      type: params.type,
      people:
        params.type === "characters" ? (parsed.Page.characters ?? []) : (parsed.Page.staff ?? []),
      pageInfo: parsed.Page.pageInfo,
    };
  }

  if (params.type === "users") {
    const data = await anilistFetch<unknown>(ADVANCED_USER_SEARCH_QUERY, {
      search: params.query,
      page: params.page,
      perPage: 24,
    });
    const parsed = parseAniList(advancedUserSearchResponseSchema, data);
    return { type: "users", users: parsed.Page.users, pageInfo: parsed.Page.pageInfo };
  }

  const data = await anilistFetch<unknown>(ADVANCED_STUDIO_SEARCH_QUERY, {
    search: params.query,
    page: params.page,
    perPage: 24,
  });
  const parsed = parseAniList(advancedStudioSearchResponseSchema, data);
  return {
    type: "studios",
    studios: parsed.Page.studios,
    pageInfo: parsed.Page.pageInfo,
  };
}

const REVIEWS_INDEX_QUERY = `
  query ReviewsIndex($page: Int) {
    Page(page: $page, perPage: 24) {
      pageInfo { hasNextPage total }
      reviews(sort: [RATING_DESC]) {
        id
        summary
        rating
        ratingAmount
        score
        createdAt
        siteUrl
        user { id name avatar { medium } }
        media { id type title { romaji english userPreferred } coverImage { large medium color } }
      }
    }
  }
`;

const REVIEW_QUERY = `
  query Review($id: Int) {
    Page(page: 1, perPage: 1) {
      reviews(id: $id) {
        id
        summary
        body
        rating
        ratingAmount
        score
        createdAt
        siteUrl
        user { id name avatar { medium } }
        media { id type title { romaji english userPreferred } coverImage { large medium color } }
      }
    }
  }
`;

export async function getReviewsIndex(
  page: number,
): Promise<{ items: Review[]; pageInfo: { total: number; hasNextPage: boolean } }> {
  "use cache: remote";
  const currentPage = Number.isSafeInteger(page) && page > 0 ? page : 1;
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.reviewsIndex(currentPage));
  cacheLife("home");

  const data = await anilistFetch<unknown>(REVIEWS_INDEX_QUERY, { page: currentPage });
  const parsed = parseAniList(reviewsIndexResponseSchema, data);

  return {
    items: compact(parsed.Page.reviews),
    pageInfo: parsed.Page.pageInfo,
  };
}

export async function getReview(id: number): Promise<Review | null> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.review(id));
  cacheLife("detail");

  const data = await anilistFetch<unknown>(REVIEW_QUERY, { id });
  const parsed = parseAniList(reviewResponseSchema, data);
  return parsed.Page.reviews[0] ?? null;
}

const MEDIA_REVIEWS_QUERY = `
  query MediaReviews($id: Int, $page: Int, $sort: ReviewSort) {
    Page(page: $page, perPage: 24) {
      pageInfo { hasNextPage total }
      reviews(mediaId: $id, sort: [$sort]) {
        id
        summary
        rating
        ratingAmount
        score
        createdAt
        updatedAt
        siteUrl
        user { id name avatar { medium } }
        media { id type title { romaji english userPreferred } coverImage { large medium color } }
      }
    }
  }
`;

const MEDIA_REVIEW_SORTS = {
  rating: "RATING_DESC",
  newest: "CREATED_AT_DESC",
  score: "SCORE_DESC",
} as const satisfies Record<MediaReviewSort, string>;

/** Every review of one title, paginated — the detail batch only carries three. */
export async function getMediaReviews(
  mediaId: number,
  sort: MediaReviewSort = "rating",
  page = 1,
): Promise<{ items: Review[]; pageInfo: { total: number; hasNextPage: boolean } }> {
  "use cache: remote";
  const currentPage = Number.isSafeInteger(page) && page > 0 ? page : 1;
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.detail(mediaId),
    ANIME_CACHE.subSection(mediaId, "reviews"),
    ANIME_CACHE.mediaReviews(mediaId, currentPage, sort),
  );
  cacheLife("home");

  const data = await anilistFetch<unknown>(MEDIA_REVIEWS_QUERY, {
    id: mediaId,
    page: currentPage,
    sort: MEDIA_REVIEW_SORTS[sort],
  });
  const parsed = parseAniList(mediaReviewsResponseSchema, data);

  return { items: parsed.Page.reviews, pageInfo: parsed.Page.pageInfo };
}

/** One page of a title's full cast connection, past the detail batch's 25. */
export async function getMediaCast(
  id: number,
  mediaType: MediaType,
  page = 1,
): Promise<{ edges: CharacterEdge[]; pageInfo: { total: number; hasNextPage: boolean } }> {
  "use cache: remote";
  const currentPage = Number.isSafeInteger(page) && page > 0 ? page : 1;
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.detail(id),
    ANIME_CACHE.characters(id),
    ANIME_CACHE.mediaCast(id, currentPage),
  );
  cacheLife("detail");

  const data = await anilistFetch<unknown>(MEDIA_CAST_QUERY, {
    id,
    page: currentPage,
    type: mediaType,
  });
  const parsed = parseAniList(mediaCastResponseSchema, data);

  return {
    edges: parsed.Media ? compactEdges(parsed.Media.characters.edges) : [],
    pageInfo: parsed.Media?.characters.pageInfo ?? { total: 0, hasNextPage: false },
  };
}

const MEDIA_EPISODES_QUERY = `
  query MediaEpisodes($id: Int) {
    Media(id: $id, type: ANIME) {
      id
      title { romaji english userPreferred }
      coverImage { medium large }
      status
      episodes
      nextAiringEpisode { episode airingAt timeUntilAiring }
      streamingEpisodes { title thumbnail url site }
      airingSchedule(notYetAired: true, page: 1, perPage: 50) {
        pageInfo { total hasNextPage }
        nodes { episode airingAt }
      }
    }
  }
`;

/**
 * The full episode shelf for one anime. Unlike the detail batch this never
 * trims `streamingEpisodes`: the dedicated page is the destination for the
 * complete list, so its payload is spent only there.
 */
export async function getMediaEpisodes(id: number) {
  "use cache: remote";
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.detail(id),
    ANIME_CACHE.subSection(id, "airing"),
    ANIME_CACHE.mediaEpisodes(id),
  );
  cacheLife("detail");

  const data = await anilistFetch<unknown>(MEDIA_EPISODES_QUERY, { id });
  const parsed = parseAniList(mediaEpisodesResponseSchema, data);
  return parsed.Media;
}

const SEASON_RANKINGS_QUERY = `
  query SeasonRankings(
    $season: MediaSeason, $year: Int, $nextSeason: MediaSeason, $nextYear: Int
  ) {
    rated: Page(page: 1, perPage: 10) {
      media(type: ANIME, season: $season, seasonYear: $year, sort: [SCORE_DESC], isAdult: false) {
        ${MEDIA_SUMMARY_FIELDS}
      }
    }
    popular: Page(page: 1, perPage: 10) {
      media(
        type: ANIME, season: $season, seasonYear: $year, sort: [POPULARITY_DESC], isAdult: false
      ) {
        ${MEDIA_SUMMARY_FIELDS}
      }
    }
    upcoming: Page(page: 1, perPage: 10) {
      media(
        type: ANIME, season: $nextSeason, seasonYear: $nextYear, sort: [POPULARITY_DESC], isAdult: false
      ) {
        ${MEDIA_SUMMARY_FIELDS}
      }
    }
  }
`;

const MANGA_SEASON_RANKINGS_QUERY = `
  query MangaSeasonRankings(
    $ratedGreater: FuzzyDateInt, $ratedLesser: FuzzyDateInt,
    $nextGreater: FuzzyDateInt, $nextLesser: FuzzyDateInt
  ) {
    rated: Page(page: 1, perPage: 10) {
      media(type: MANGA, startDate_greater: $ratedGreater, startDate_lesser: $ratedLesser, sort: [SCORE_DESC], isAdult: false) {
        ${MEDIA_SUMMARY_FIELDS}
      }
    }
    popular: Page(page: 1, perPage: 10) {
      media(type: MANGA, startDate_greater: $ratedGreater, startDate_lesser: $ratedLesser, sort: [POPULARITY_DESC], isAdult: false) {
        ${MEDIA_SUMMARY_FIELDS}
      }
    }
    upcoming: Page(page: 1, perPage: 10) {
      media(type: MANGA, startDate_greater: $nextGreater, startDate_lesser: $nextLesser, sort: [POPULARITY_DESC], isAdult: false) {
        ${MEDIA_SUMMARY_FIELDS}
      }
    }
  }
`;

export interface SeasonRankings {
  rated: Media[];
  popular: Media[];
  upcoming: Media[];
  season: MediaSeason;
  seasonYear: number;
  nextSeason: MediaSeason;
  nextSeasonYear: number;
}

export async function getSeasonRankings(
  season: MediaSeason,
  year: number,
  mediaType: MediaType = "ANIME",
): Promise<SeasonRankings> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.rankings(season, year, mediaType));
  cacheLife("home");

  const next = shiftSeason(season, year, 1);
  // Manga carries no seasonYear, so its "season" is a start-date window
  // (calendar quarters, matching getCurrentSeason) instead of enum args.
  const data =
    mediaType === "MANGA"
      ? await anilistFetch<unknown>(MANGA_SEASON_RANKINGS_QUERY, {
          ratedGreater: seasonDateBounds(season, year).greater,
          ratedLesser: seasonDateBounds(season, year).lesser,
          nextGreater: seasonDateBounds(next.season, next.seasonYear).greater,
          nextLesser: seasonDateBounds(next.season, next.seasonYear).lesser,
        })
      : await anilistFetch<unknown>(SEASON_RANKINGS_QUERY, {
          season,
          year,
          nextSeason: next.season,
          nextYear: next.seasonYear,
        });
  const parsed = parseAniList(seasonRankingsResponseSchema, data);

  return {
    rated: trimCardList(parsed.rated.media),
    popular: trimCardList(parsed.popular.media),
    upcoming: trimCardList(parsed.upcoming.media),
    season,
    seasonYear: year,
    nextSeason: next.season,
    nextSeasonYear: next.seasonYear,
  };
}

const BIRTHDAYS_QUERY = `
  query Birthdays {
    characters: Page(page: 1, perPage: 8) {
      characters(isBirthday: true) {
        id
        name { full }
        image { medium }
      }
    }
    staff: Page(page: 1, perPage: 8) {
      staff(isBirthday: true) {
        id
        name { full }
        image { medium }
      }
    }
  }
`;

export async function getBirthdays(): Promise<{
  characters: SearchPerson[];
  staff: SearchPerson[];
}> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.birthdays);
  cacheLife("home");

  const data = await anilistFetch<unknown>(BIRTHDAYS_QUERY, {});
  const parsed = parseAniList(birthdaysResponseSchema, data);

  return {
    characters: compact(parsed.characters.characters),
    staff: compact(parsed.staff.staff),
  };
}

// One request for the whole homepage feed. The sections used to make four
// separate calls (primary, secondary, top-100 preview, genres), which on a cold
// render meant four round trips paced 300ms apart by the rate limiter.
const HOME_FEED_QUERY = `
  query HomeFeed(
    $season: MediaSeason, $seasonYear: Int, $airingStart: Int, $airingEnd: Int
  ) {
    trending: Page(page: 1, perPage: 14) {
      media(type: ANIME, sort: [TRENDING_DESC], isAdult: false) {
        ${MEDIA_CARD_FIELDS}
      }
    }
    popular: Page(page: 1, perPage: 5) {
      media(type: ANIME, sort: [POPULARITY_DESC], season: $season, seasonYear: $seasonYear, isAdult: false) {
        ${MEDIA_CARD_FIELDS}
      }
    }
    upcoming: Page(page: 1, perPage: 7) {
      media(type: ANIME, status: NOT_YET_RELEASED, sort: [POPULARITY_DESC], isAdult: false) {
        ${MEDIA_CARD_FIELDS}
      }
    }
    alltimepopular: Page(page: 1, perPage: 7) {
      media(type: ANIME, sort: [POPULARITY_DESC], isAdult: false) {
        ${MEDIA_CARD_FIELDS}
      }
    }
    top100: Page(page: 1, perPage: 10) {
      media(type: ANIME, sort: [SCORE_DESC], isAdult: false) {
        ${MEDIA_CARD_FIELDS}
      }
    }
    mangaTrending: Page(page: 1, perPage: 7) {
      media(type: MANGA, sort: [TRENDING_DESC], isAdult: false) {
        ${MEDIA_CARD_FIELDS}
      }
    }
    reviews: Page(page: 1, perPage: 5) {
      reviews(sort: [RATING_DESC]) {
        id
        summary
        rating
        ratingAmount
        score
        createdAt
        updatedAt
        siteUrl
        user { id name avatar { medium } }
        media { id type title { romaji english userPreferred } coverImage { large medium color } }
      }
    }
    airing: Page(perPage: 12) {
      airingSchedules(airingAt_greater: $airingStart, airingAt_lesser: $airingEnd, sort: [TIME]) {
        episode
        airingAt
        media {
          ${AIRING_MEDIA_FIELDS}
          externalLinks { url site type icon color }
        }
      }
    }
  }
`;

export interface HomeFeed {
  trending: Media[];
  popular: Media[];
  upcoming: Media[];
  alltimepopular: Media[];
  top100: Media[];
  mangaTrending: Media[];
  reviews: Review[];
  airingSchedules: AiringScheduleNode[];
}

/**
 * Hourly bucket shared by every homepage section so they land on one cache
 * entry: the whole feed is a single upstream request instead of six.
 */
export function getHomeBucket(now = Date.now()): number {
  // "use cache" keys on arguments, so the bucket *is* part of the cache key. A
  // 5-minute bucket meant the home feed got a brand-new key every five minutes
  // - a new entry nobody reads again, and an origin call each time - even
  // though cacheLife("home") allows an hour. Round to the hour it revalidates
  // on instead. The value is epoch seconds, matching AniList's airingAt.
  return Math.floor(now / 3_600_000) * 3600;
}

export async function getHomeFeed(
  bucket: number,
  // Resolved by the caller at request time. The season must be an argument,
  // not a clock read in here: a cached body would otherwise keep serving the
  // season that was current when the entry was first filled.
  currentSeason: { season: MediaSeason; seasonYear: number },
): Promise<HomeFeed> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.homeFeed);
  cacheLife("home");

  const data = await anilistFetch<unknown>(HOME_FEED_QUERY, {
    season: currentSeason.season,
    seasonYear: currentSeason.seasonYear,
    airingStart: bucket,
    airingEnd: bucket + 64_800,
  });
  const parsed = parseAniList(homeFeedResponseSchema, data);

  return {
    trending: trimCardList(parsed.trending.media),
    popular: trimCardList(parsed.popular.media),
    upcoming: trimCardList(parsed.upcoming.media),
    alltimepopular: trimCardList(parsed.alltimepopular.media),
    top100: trimCardList(parsed.top100.media),
    mangaTrending: trimCardList(parsed.mangaTrending.media),
    reviews: parsed.reviews.reviews,
    airingSchedules: compact(parsed.airing.airingSchedules),
  };
}

/**
 * AniList's genre list is a closed set of nineteen values; it lives in
 * `lib/genres.ts` so components can import it without a server boundary.
 */

const HERO_FIELDS = `
  id
  idMal
  title { romaji english native userPreferred }
  coverImage { extraLarge large color }
  bannerImage
  description(asHtml: true)
  averageScore
  meanScore
  weightedScore
  isLicensed
  popularity
  favourites
  format
  status
  episodes
  duration
  season
  seasonYear
  startDate { year month day }
  endDate { year month day }
  countryOfOrigin
  genres
  synonyms
  source
  studios(isMain: true) { nodes { id name siteUrl } }
  nextAiringEpisode { episode airingAt timeUntilAiring }
  # streamingEpisodes takes no perPage on AniList; the list is capped in JS.
  streamingEpisodes { title thumbnail url site }
  trailer { id site thumbnail }
  externalLinks { url site type icon color }
  trends(sort: [DATE_DESC], perPage: 30) {
    nodes { date trending averageScore popularity }
  }
`;

// The detail batch is the hot path: Japanese + English dubs only. The full
// eight-language set lives on the dedicated cast page query below — AniList
// rejects selection sets with more than eight aliases of one field, and
// every extra alias is another resolver pass per cast edge.
const CHARACTERS_SUBFIELDS = `
  edges {
    role
    vaJAPANESE: voiceActors(language: JAPANESE) { id name { full } image { medium } }
    vaENGLISH: voiceActors(language: ENGLISH) { id name { full } image { medium } }
    node { id name { full } image { medium } }
  }
`;

const CAST_CHARACTERS_SUBFIELDS = `
  edges {
    role
    vaJAPANESE: voiceActors(language: JAPANESE) { id name { full } image { medium } }
    vaENGLISH: voiceActors(language: ENGLISH) { id name { full } image { medium } }
    vaKOREAN: voiceActors(language: KOREAN) { id name { full } image { medium } }
    vaITALIAN: voiceActors(language: ITALIAN) { id name { full } image { medium } }
    vaSPANISH: voiceActors(language: SPANISH) { id name { full } image { medium } }
    vaPORTUGUESE: voiceActors(language: PORTUGUESE) { id name { full } image { medium } }
    vaFRENCH: voiceActors(language: FRENCH) { id name { full } image { medium } }
    vaGERMAN: voiceActors(language: GERMAN) { id name { full } image { medium } }
    node { id name { full } image { medium } }
  }
`;

const ACTIVITY_FEED_QUERY = `
  query ActivityFeed($page: Int, $perPage: Int, $userId: Int, $typeIn: [ActivityType]) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total hasNextPage }
      activities(userId: $userId, type_in: $typeIn, sort: [ID_DESC]) {
        ... on TextActivity {
          id
          text
          createdAt
          likeCount
          replyCount
          siteUrl
          user { id name avatar { medium } }
        }
        ... on ListActivity {
          id
          status
          progress
          createdAt
          likeCount
          replyCount
          siteUrl
          user { id name avatar { medium } }
          media {
            id
            type
            title { romaji english userPreferred }
            coverImage { large medium color }
            format
            status
            episodes
            chapters
            volumes
            averageScore
          }
        }
      }
    }
  }
`;

const ACTIVITY_TYPE_IN = {
  all: ["TEXT", "ANIME_LIST", "MANGA_LIST", "MEDIA_LIST"],
  text: ["TEXT"],
  list: ["ANIME_LIST", "MANGA_LIST", "MEDIA_LIST"],
} as const satisfies Record<ActivityTypeParam, readonly string[]>;

/** Latest public activity (text posts + list updates), optionally per user. */
export async function getActivityFeed(options: {
  userId?: number | undefined;
  type?: ActivityTypeParam | undefined;
  page?: number | undefined;
}): Promise<{ items: ActivityItem[]; pageInfo: { total: number; hasNextPage: boolean } }> {
  "use cache: remote";
  const type = options.type ?? "all";
  const page =
    Number.isSafeInteger(options.page) && (options.page ?? 0) > 0 ? (options.page as number) : 1;
  const scope = options.userId === undefined ? "global" : `user-${options.userId}`;
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.activityFeed(scope, type, page));
  cacheLife("trending");

  const variables: Record<string, unknown> = {
    page,
    perPage: 25,
    typeIn: ACTIVITY_TYPE_IN[type],
  };
  if (options.userId !== undefined) variables["userId"] = options.userId;

  const data = await anilistFetch<unknown>(ACTIVITY_FEED_QUERY, variables);
  const parsed = parseAniList(activityFeedResponseSchema, data);

  return { items: parsed.Page.activities, pageInfo: parsed.Page.pageInfo };
}

const THREAD_SUMMARY_FIELDS = `
  id
  title
  replyCount
  viewCount
  likeCount
  isSticky
  isLocked
  repliedAt
  createdAt
  updatedAt
  siteUrl
  user { id name avatar { medium } }
  categories { id name }
  mediaCategories {
    id
    type
    title { romaji english userPreferred }
    coverImage { large medium color }
    format
    status
    episodes
    chapters
    volumes
    averageScore
  }
`;

const THREADS_QUERY = `
  query Threads($page: Int, $sort: ThreadSort) {
    Page(page: $page, perPage: 24) {
      pageInfo { total hasNextPage }
      threads(sort: [$sort]) {
        ${THREAD_SUMMARY_FIELDS}
      }
    }
  }
`;

export type ThreadSortParam = "replied" | "viewed";

const THREAD_SORTS = {
  replied: "REPLIED_AT_DESC",
  viewed: "VIEW_COUNT_DESC",
} as const satisfies Record<ThreadSortParam, string>;

/** Forum thread index under one sort. */
export async function getThreads(
  sort: ThreadSortParam = "replied",
  page = 1,
): Promise<{ items: ThreadSummary[]; pageInfo: { total: number; hasNextPage: boolean } }> {
  "use cache: remote";
  const currentPage = Number.isSafeInteger(page) && page > 0 ? page : 1;
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.threads(sort, currentPage));
  cacheLife("home");

  const data = await anilistFetch<unknown>(THREADS_QUERY, {
    page: currentPage,
    sort: THREAD_SORTS[sort],
  });
  const parsed = parseAniList(threadsResponseSchema, data);

  return { items: parsed.Page.threads, pageInfo: parsed.Page.pageInfo };
}

const THREAD_DETAIL_QUERY = `
  query ThreadDetail($id: Int, $page: Int) {
    Thread(id: $id) {
      ${THREAD_SUMMARY_FIELDS}
      body
    }
    comments: Page(page: $page, perPage: 25) {
      pageInfo { total hasNextPage }
      threadComments(threadId: $id, sort: [ID]) {
        id
        comment
        likeCount
        createdAt
        siteUrl
        user { id name avatar { medium } }
        childComments
      }
    }
  }
`;

/** One thread body plus one page of its comments (nested replies included). */
export async function getThread(
  id: number,
  page = 1,
): Promise<{
  thread: ThreadDetail;
  comments: ThreadCommentItem[];
  pageInfo: { total: number; hasNextPage: boolean };
} | null> {
  "use cache: remote";
  const currentPage = Number.isSafeInteger(page) && page > 0 ? page : 1;
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.thread(id), ANIME_CACHE.threadComments(id, currentPage));
  cacheLife("home");

  const data = await anilistFetch<unknown>(THREAD_DETAIL_QUERY, { id, page: currentPage });
  const parsed = parseAniList(threadDetailResponseSchema, data);
  if (!parsed.Thread) return null;

  return {
    thread: parsed.Thread,
    comments: parsed.comments.threadComments,
    pageInfo: parsed.comments.pageInfo,
  };
}

const MEDIA_CAST_QUERY = `
  query MediaCast($id: Int, $page: Int, $type: MediaType) {
    Media(id: $id, type: $type) {
      id
      characters(page: $page, perPage: 50, sort: [ROLE, RELEVANCE]) {
        pageInfo { total hasNextPage }
        ${CAST_CHARACTERS_SUBFIELDS}
      }
    }
  }
`;

const STAFF_SUBFIELDS = `
  edges { role node { id name { full } image { medium } } }
`;

// Relations render as a compact list: cover, title, relation type. Shipping
// MEDIA_SUMMARY_FIELDS there cost ~49 KB on a long-running series.
const RELATION_MEDIA_FIELDS = `
  id
  type
  siteUrl
  format
  seasonYear
  episodes
  chapters
  volumes
  status
  averageScore
  startDate { year month day }
  title { romaji english userPreferred }
  coverImage { large medium color }
`;

const RELATIONS_SUBFIELDS = `
  edges {
    relationType(version: 2)
    node {
      ${RELATION_MEDIA_FIELDS}
    }
  }
`;

const RECOMMENDATIONS_SUBFIELDS = `
  nodes {
    rating
    user { id name }
    mediaRecommendation {
      ${MEDIA_SUMMARY_FIELDS}
    }
  }
`;

const AIRING_SCHEDULE_SUBFIELDS = `
  nodes { episode airingAt }
`;

const REVIEWS_SUBFIELDS = `
  nodes {
    id
    summary
    rating
    ratingAmount
    score
    createdAt
    siteUrl
    user { id name avatar { medium } }
  }
`;

const ANIME_PAGE_BATCH_QUERY = `
  query AnimePageBatch($id: Int) {
    Media(id: $id, type: ANIME) {
      ${HERO_FIELDS}
      tags { id name description category rank isGeneralSpoiler isMediaSpoiler isAdult }
      stats {
        scoreDistribution { score amount }
        statusDistribution { status amount }
        airingProgression { episode score }
      }
      rankings { rank type format year season allTime context }
      characters(page: 1, perPage: 25, sort: [ROLE, RELEVANCE]) {
        ${CHARACTERS_SUBFIELDS}
      }
      staff(page: 1, perPage: 25) {
        ${STAFF_SUBFIELDS}
      }
      relations {
        ${RELATIONS_SUBFIELDS}
      }
      recommendations(page: 1, perPage: 6, sort: [RATING_DESC]) {
        ${RECOMMENDATIONS_SUBFIELDS}
      }
      airingSchedule(notYetAired: true, perPage: 10) {
        ${AIRING_SCHEDULE_SUBFIELDS}
      }
      reviews(page: 1, perPage: 3, sort: [RATING_DESC]) {
        ${REVIEWS_SUBFIELDS}
      }
    }
  }
`;

export interface AnimePageBatch {
  media: Media | null;
  characters: CharacterEdge[];
  staff: StaffEdge[];
  relations: RelationEdge[];
  recommendations: RecommendationNode[];
  airingSchedule: AiringScheduleNode[];
  reviews: Review[];
}

/**
 * Degraded-mode detail fetch: hero + all sub-sections in ONE AniList request
 * instead of six. Every section on /anime/[id] reads this same cached entry,
 * so concurrent Suspense boundaries collapse onto a single origin call via
 * `use cache` + request dedup. Freshness uses `home` (most sections already
 * did); static sections refresh slightly more often — right tradeoff while
 * the API is capped at 30 req/min.
 */
export async function getAnimePageBatch(id: number): Promise<AnimePageBatch> {
  "use cache: remote";
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.detail(id),
    ANIME_CACHE.characters(id),
    ANIME_CACHE.staff(id),
    ANIME_CACHE.subSection(id, "relations"),
    ANIME_CACHE.subSection(id, "recs"),
    ANIME_CACHE.subSection(id, "airing"),
    ANIME_CACHE.subSection(id, "tags"),
    ANIME_CACHE.subSection(id, "stats"),
    ANIME_CACHE.subSection(id, "reviews"),
  );
  cacheLife("detail");

  const empty: AnimePageBatch = {
    media: null,
    characters: [],
    staff: [],
    relations: [],
    recommendations: [],
    airingSchedule: [],
    reviews: [],
  };

  try {
    const data = await anilistFetch<unknown>(ANIME_PAGE_BATCH_QUERY, { id });
    const parsed = parseAniList(animePageBatchResponseSchema, data);
    const m = parsed.Media;
    if (!m) return empty;
    const media = withEpisodeLimit(withProgressionLimit(m));
    return {
      media,
      characters: compactEdges(m.characters.edges),
      staff: compactEdges(m.staff.edges),
      relations: compactEdges(m.relations.edges).slice(0, RELATIONS_LIMIT),
      recommendations: compactRecommendations(m.recommendations.nodes),
      // This query selects only episode + airingAt (see
      // AIRING_SCHEDULE_SUBFIELDS), so a row cannot be checked against a media
      // entry here — filtering on `node.media` would drop every row. Null rows
      // are still removed.
      airingSchedule: compact(m.airingSchedule.nodes),
      reviews: compact(m.reviews.nodes),
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return empty;
    throw error;
  }
}

const ANIME_CALENDAR_QUERY = `
  query AnimeCalendar($id: Int) {
    Media(id: $id, type: ANIME) {
      id
      title { romaji english userPreferred }
      coverImage { medium }
      genres
      airingSchedule(notYetAired: true, perPage: 50) {
        nodes { episode airingAt }
      }
    }
  }
`;

export interface AnimeCalendar {
  media: Media;
  schedule: AiringScheduleNode[];
}

export async function getAnimeCalendar(id: number): Promise<AnimeCalendar | null> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.detail(id), ANIME_CACHE.subSection(id, "airing"));
  cacheLife("detail");

  const data = await anilistFetch<unknown>(ANIME_CALENDAR_QUERY, { id });
  const parsed = parseAniList(animeCalendarResponseSchema, data);
  const media = parsed.Media;
  if (!media) return null;

  return {
    media,
    schedule: compact(media.airingSchedule.nodes),
  };
}

const MANGA_PAGE_BATCH_QUERY = `  query MangaPageBatch($id: Int) {
    Media(id: $id, type: MANGA) {
      id
      idMal
      type
      title { romaji english native userPreferred }
      coverImage { extraLarge large color }
      bannerImage
      description(asHtml: true)
      averageScore
      meanScore
      weightedScore
      isLicensed
      popularity
      favourites
      format
      status
      chapters
      volumes
      startDate { year month day }
      endDate { year month day }
      countryOfOrigin
      genres
      synonyms
      source
      externalLinks { url site type icon color }
      tags { id name description category rank isGeneralSpoiler isMediaSpoiler isAdult }
      stats {
        scoreDistribution { score amount }
        statusDistribution { status amount }
        airingProgression { episode score }
      }
      rankings { rank type format year season allTime context }
      trends(sort: [DATE_DESC], perPage: 30) {
        nodes { date trending averageScore popularity }
      }
      characters(page: 1, perPage: 25, sort: [ROLE, RELEVANCE]) {
        ${CHARACTERS_SUBFIELDS}
      }
      staff(page: 1, perPage: 25) {
        ${STAFF_SUBFIELDS}
      }
      relations {
        ${RELATIONS_SUBFIELDS}
      }
      recommendations(page: 1, perPage: 6, sort: [RATING_DESC]) {
        ${RECOMMENDATIONS_SUBFIELDS}
      }
      reviews(page: 1, perPage: 3, sort: [RATING_DESC]) {
        ${REVIEWS_SUBFIELDS}
      }
    }
  }
`;

export interface MangaPageBatch {
  media: Media | null;
  characters: CharacterEdge[];
  staff: StaffEdge[];
  relations: RelationEdge[];
  recommendations: RecommendationNode[];
  reviews: Review[];
}

/**
 * Manga counterpart to `getAnimePageBatch`. Same one-request shape and cache
 * profile, minus airing schedules and streaming data. Media IDs are unique
 * across AniList types, so the per-id detail/section tags stay shared.
 */
export async function getMangaPageBatch(id: number): Promise<MangaPageBatch> {
  "use cache: remote";
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.detail(id),
    ANIME_CACHE.characters(id),
    ANIME_CACHE.staff(id),
    ANIME_CACHE.subSection(id, "relations"),
    ANIME_CACHE.subSection(id, "recs"),
    ANIME_CACHE.subSection(id, "tags"),
    ANIME_CACHE.subSection(id, "stats"),
    ANIME_CACHE.subSection(id, "reviews"),
  );
  cacheLife("detail");

  const empty: MangaPageBatch = {
    media: null,
    characters: [],
    staff: [],
    relations: [],
    recommendations: [],
    reviews: [],
  };

  try {
    const data = await anilistFetch<unknown>(MANGA_PAGE_BATCH_QUERY, { id });
    const parsed = parseAniList(mangaPageBatchResponseSchema, data);
    const m = parsed.Media;
    if (!m) return empty;
    return {
      media: withProgressionLimit(m),
      characters: compactEdges(m.characters.edges),
      staff: compactEdges(m.staff.edges),
      relations: compactEdges(m.relations.edges).slice(0, RELATIONS_LIMIT),
      recommendations: compactRecommendations(m.recommendations.nodes),
      reviews: compact(m.reviews.nodes),
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return empty;
    throw error;
  }
}

// The franchise view only needs the current title and its relation graph; the
// full detail batch would drag characters, staff, and recommendations along.
const FRANCHISE_QUERY = `
  query Franchise($id: Int, $type: MediaType) {
    Media(id: $id, type: $type) {
      id
      type
      title { romaji english userPreferred }
      coverImage { large medium color }
      format
      seasonYear
      episodes
      chapters
      volumes
      status
      averageScore
      startDate { year month day }
      genres
      relations {
        ${RELATIONS_SUBFIELDS}
      }
    }
  }
`;

export interface Franchise {
  media: Media | null;
  relations: RelationEdge[];
}

export async function getFranchise(id: number, mediaType: MediaType = "ANIME"): Promise<Franchise> {
  "use cache: remote";
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.detail(id),
    ANIME_CACHE.franchise(id),
    ANIME_CACHE.subSection(id, "relations"),
  );
  cacheLife("detail");

  const data = await anilistFetch<unknown>(FRANCHISE_QUERY, { id, type: mediaType });
  const parsed = parseAniList(franchiseResponseSchema, data);

  return {
    media: parsed.Media,
    relations: compactEdges(parsed.Media?.relations.edges),
  };
}

export interface FranchiseGraph {
  media: Media | null;
  entries: FranchiseEntry[];
  /** True when depth/budget caps left part of the graph unexplored. */
  truncated: boolean;
}

const FRANCHISE_MAX_DEPTH = 3;
const FRANCHISE_MAX_EXPANSIONS = 15;

// Main-chain relations expand before side content, so the expansion budget
// is spent reaching sequels/prequels rather than specials and spin-offs.
const FRANCHISE_RELATION_PRIORITY: Record<string, number> = {
  SEQUEL: 0,
  PREQUEL: 0,
  PARENT: 1,
  ADAPTATION: 1,
  SOURCE: 2,
  SUMMARY: 3,
  SIDE_STORY: 4,
  SPIN_OFF: 4,
  CHARACTER: 5,
  ALTERNATIVE: 5,
  COMPILATION: 6,
  CONTAINS: 6,
  SAME_UNIVERSE: 6,
  OTHER: 7,
};

function relationPriority(relationType: string): number {
  return FRANCHISE_RELATION_PRIORITY[relationType] ?? 7;
}

/**
 * Transitive franchise graph over `Media.relations`.
 *
 * AniList relation graphs are star-shaped around source titles, but sequel
 * chains only connect through their neighbours, so one hop from a mid-chain
 * title misses cousins. Expansion is a priority walk (main-chain relations
 * first, earliest releases next): every discovered title is included in the
 * timeline, while upstream fetches are capped at 15 expansions — a hub like
 * One Piece lists ~65 direct relations, all shown, without paying an
 * unbounded crawl. Side branches stop at depth 3; sequel/prequel chains
 * keep expanding past it within the same budget. Each expansion is the
 * cached `getFranchise`
 * read; a failed expansion (rate limit, timeout) degrades that node to a
 * leaf and marks the graph truncated instead of failing the page.
 */
export async function getFranchiseGraph(
  id: number,
  mediaType: MediaType = "ANIME",
  includeAll = false,
): Promise<FranchiseGraph> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.detail(id), ANIME_CACHE.franchise(id));
  cacheLife("detail");

  const root = await getFranchise(id, mediaType);
  if (!root.media) return { media: null, entries: [], truncated: false };

  const rootType = root.media.type ?? mediaType;
  const eligible = (nodeType: string | undefined) => includeAll || nodeType === rootType;

  const visited = new Map<number, FranchiseEntry>();
  visited.set(root.media.id, {
    node: root.media,
    relation: "This title",
    current: true,
    depth: 0,
  });

  // Discovered-but-unexpanded nodes, best candidate first.
  interface Pending {
    entry: FranchiseEntry;
    priority: number;
  }
  const pending: Pending[] = [];
  const enqueue = (edges: typeof root.relations, depth: number) => {
    for (const edge of edges) {
      const node = edge.node;
      if (!node || visited.has(node.id) || !eligible(node.type)) continue;
      const entry: FranchiseEntry = {
        node,
        relation: edge.relationType.replaceAll("_", " "),
        current: false,
        depth,
      };
      visited.set(node.id, entry);
      pending.push({ entry, priority: relationPriority(edge.relationType) });
    }
  };

  enqueue(root.relations, 1);

  let truncated = false;
  let expansions = 0;
  while (pending.length > 0 && expansions < FRANCHISE_MAX_EXPANSIONS) {
    pending.sort(
      (a, b) => a.priority - b.priority || compareFranchiseNodes(a.entry.node, b.entry.node),
    );
    const next = pending.shift()!;
    // Depth caps side branches only: main-chain sequel/prequel links keep
    // expanding (long-running chains exceed depth 3 from their first title).
    if (next.entry.depth >= FRANCHISE_MAX_DEPTH && next.priority > 1) continue;
    const nodeType = next.entry.node.type;
    if (nodeType !== "ANIME" && nodeType !== "MANGA") continue;
    expansions++;
    let expanded: Awaited<ReturnType<typeof getFranchise>> | null = null;
    try {
      expanded = await getFranchise(next.entry.node.id, nodeType);
    } catch {
      truncated = true;
      continue;
    }
    for (const edge of expanded.relations) {
      const node = edge.node;
      if (!node || visited.has(node.id) || !eligible(node.type)) continue;
      const entry: FranchiseEntry = {
        node,
        relation: edge.relationType.replaceAll("_", " "),
        current: false,
        depth: next.entry.depth + 1,
      };
      visited.set(node.id, entry);
      pending.push({ entry, priority: relationPriority(edge.relationType) });
    }
  }
  if (pending.some((p) => p.entry.depth < FRANCHISE_MAX_DEPTH || p.priority <= 1)) truncated = true;

  return {
    media: root.media,
    entries: [...visited.values()].sort((a, b) => compareFranchiseNodes(a.node, b.node)),
    truncated,
  };
}

function normalizeUserName(name: string): string {
  return name.trim().slice(0, 50);
}

const POPULAR_CHARACTERS_QUERY = `
  query PopularCharacters($page: Int) {
    Page(page: $page, perPage: 50) {
      pageInfo { total hasNextPage }
      characters(sort: [FAVOURITES_DESC]) {
        id
        name { full native }
        image { large medium }
        favourites
      }
    }
  }
`;

const POPULAR_STAFF_QUERY = `
  query PopularStaff($page: Int) {
    Page(page: $page, perPage: 50) {
      pageInfo { total hasNextPage }
      staff(sort: [FAVOURITES_DESC]) {
        id
        name { full native }
        image { large medium }
        favourites
      }
    }
  }
`;

export interface PopularPeople {
  people: SearchPerson[];
  pageInfo: { total: number; hasNextPage: boolean };
}

export async function getPopularCharacters(page = 1): Promise<PopularPeople> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.popularPeople("characters", page));
  cacheLife("home");

  const data = await anilistFetch<unknown>(POPULAR_CHARACTERS_QUERY, { page });
  const parsed = parseAniList(popularCharactersResponseSchema, data);
  return { people: compact(parsed.Page.characters), pageInfo: parsed.Page.pageInfo };
}

export async function getPopularStaff(page = 1): Promise<PopularPeople> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.popularPeople("staff", page));
  cacheLife("home");

  const data = await anilistFetch<unknown>(POPULAR_STAFF_QUERY, { page });
  const parsed = parseAniList(popularStaffResponseSchema, data);
  return { people: compact(parsed.Page.staff), pageInfo: parsed.Page.pageInfo };
}

const POPULAR_STUDIOS_QUERY = `
  query PopularStudios($page: Int) {
    Page(page: $page, perPage: 50) {
      pageInfo { total hasNextPage }
      studios(sort: [FAVOURITES_DESC]) {
        id
        name
        isAnimationStudio
        favourites
      }
    }
  }
`;

export interface PopularStudios {
  studios: SearchStudio[];
  pageInfo: { total: number; hasNextPage: boolean };
}

export async function getPopularStudios(page = 1): Promise<PopularStudios> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.popularPeople("studios", page));
  cacheLife("home");

  const data = await anilistFetch<unknown>(POPULAR_STUDIOS_QUERY, { page });
  const parsed = parseAniList(popularStudiosResponseSchema, data);
  return { studios: parsed.Page.studios, pageInfo: parsed.Page.pageInfo };
}

const USER_PROFILE_QUERY = `
  query UserProfile($name: String) {
    User(name: $name) {
      id
      name
      about(asHtml: true)
      avatar { large medium }
      bannerImage
      createdAt
      siteUrl
      statistics {
        anime { count meanScore minutesWatched episodesWatched }
        manga { count meanScore chaptersRead volumesRead }
      }
      favourites {
        anime { nodes { ${MEDIA_CARD_FIELDS} } }
        manga { nodes { ${MEDIA_CARD_FIELDS} } }
        characters { nodes { id name { full } image { medium } } }
        staff { nodes { id name { full } image { medium } } }
        studios { nodes { id name isAnimationStudio favourites } }
      }
    }
  }
`;

export async function getUserProfile(name: string): Promise<UserProfile | null> {
  "use cache: remote";
  const key = normalizeUserName(name);
  if (!key) return null;
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.user(key));
  cacheLife("detail");

  try {
    const data = await anilistFetch<unknown>(USER_PROFILE_QUERY, { name: key });
    const parsed = parseAniList(userProfileResponseSchema, data);
    const user = parsed.User;
    if (!user) return null;

    return {
      ...user,
      favourites: {
        anime: compact(user.favourites.anime.nodes),
        manga: compact(user.favourites.manga.nodes),
        characters: compact(user.favourites.characters.nodes),
        staff: compact(user.favourites.staff.nodes),
        studios: compact(user.favourites.studios.nodes),
      },
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return null;
    throw error;
  }
}

const USER_INSIGHTS_QUERY = `
  query UserInsights($name: String) {
    User(name: $name) {
      statistics {
        anime {
          statuses { status count }
          releaseYears { releaseYear count }
        }
        manga {
          statuses { status count }
          releaseYears { releaseYear count }
        }
      }
    }
  }
`;

export async function getUserInsights(name: string): Promise<UserInsights | null> {
  "use cache: remote";
  const key = normalizeUserName(name);
  if (!key) return null;
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.userInsights(key));
  cacheLife("detail");

  try {
    const data = await anilistFetch<unknown>(USER_INSIGHTS_QUERY, { name: key });
    const parsed = parseAniList(userInsightsResponseSchema, data);
    const user = parsed.User;
    if (!user) return null;

    return {
      anime: {
        statuses: compact(user.statistics.anime.statuses),
        releaseYears: compact(user.statistics.anime.releaseYears),
      },
      manga: {
        statuses: compact(user.statistics.manga.statuses),
        releaseYears: compact(user.statistics.manga.releaseYears),
      },
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return null;
    throw error;
  }
}

const USER_LIST_QUERY = `  query UserList($name: String, $type: MediaType, $status: MediaListStatus, $page: Int, $perPage: Int, $sort: MediaListSort) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total hasNextPage }
      mediaList(userName: $name, type: $type, status: $status, sort: [$sort]) {
        id
        status
        progress
        progressVolumes
        score(format: POINT_10_DECIMAL)
        updatedAt
        notes
        repeat
        priority
        startedAt { year month day }
        completedAt { year month day }
        media {
          id
          type
          title { romaji english userPreferred }
          coverImage { large medium color }
          format
          status
          episodes
          chapters
          volumes
          averageScore
        }
      }
    }
  }
`;

export async function getUserList(
  name: string,
  type: MediaType,
  status: MediaListStatus,
  page: number,
  perPage = 25,
  sort: MediaListSort = "UPDATED_TIME_DESC",
): Promise<UserListPage> {
  "use cache: remote";
  const key = normalizeUserName(name);
  if (!key) {
    return { entries: [], pageInfo: { total: 0, hasNextPage: false } };
  }
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.userList(key, type, status, page));
  cacheLife("home");

  try {
    const data = await anilistFetch<unknown>(USER_LIST_QUERY, {
      name: key,
      type,
      status,
      page,
      perPage,
      sort,
    });
    const parsed = parseAniList(userListResponseSchema, data);

    return {
      entries: compact(parsed.Page.mediaList),
      pageInfo: parsed.Page.pageInfo,
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) {
      return { entries: [], pageInfo: { total: 0, hasNextPage: false } };
    }
    throw error;
  }
}

const USER_STATS_INSIGHTS_QUERY = `
  query UserStatsInsights($name: String) {
    User(name: $name) {
      stats {
        activityHistory { date amount level }
        favouredGenres { genre amount }
        favouredTags { tag { id name } amount }
        favouredActors { staff { id name { full native } image { medium large } favourites } amount }
        favouredStaff { staff { id name { full native } image { medium large } favourites } amount }
        favouredStudios { studio { id name isAnimationStudio favourites } amount }
      }
    }
  }
`;

/** `User.stats` favoured aggregates + activity history for the insights panel. */
export async function getUserStatsInsights(name: string): Promise<UserStatsInsights | null> {
  "use cache: remote";
  const key = normalizeUserName(name);
  if (!key) return null;
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.userStats(key));
  cacheLife("detail");

  try {
    const data = await anilistFetch<unknown>(USER_STATS_INSIGHTS_QUERY, { name: key });
    const parsed = parseAniList(userStatsInsightsResponseSchema, data);
    return parsed.User?.stats ?? null;
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return null;
    throw error;
  }
}

const MEDIA_LIST_COLLECTION_QUERY = `
  query MediaListCollection($name: String, $type: MediaType, $chunk: Int) {
    MediaListCollection(userName: $name, type: $type, chunk: $chunk, perChunk: 500) {
      hasNextChunk
      lists {
        name
        isCustomList
        status
        entries {
          id
          status
          score(format: POINT_10_DECIMAL)
          progress
          progressVolumes
          repeat
          priority
          notes
          startedAt { year month day }
          completedAt { year month day }
          updatedAt
          media {
            id
            type
            title { romaji english userPreferred }
            coverImage { large medium color }
            format
            status
            episodes
            chapters
            volumes
            averageScore
          }
        }
      }
    }
  }
`;

/**
 * A user's custom (named) public lists for one media type. Chunks slice
 * every list proportionally, so up to three chunks are merged by list name;
 * the filter to custom lists happens inside the cached function so the
 * cache entry only carries what the profile renders.
 */
export async function getUserCustomLists(name: string, type: MediaType): Promise<UserListGroup[]> {
  "use cache: remote";
  const key = normalizeUserName(name);
  if (!key) return [];
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.userCustomLists(key, type));
  cacheLife("detail");

  const merged = new Map<string, UserListGroup>();
  try {
    for (let chunk = 1; chunk <= 3; chunk++) {
      const data = await anilistFetch<unknown>(MEDIA_LIST_COLLECTION_QUERY, {
        name: key,
        type,
        chunk,
      });
      const parsed = parseAniList(mediaListCollectionResponseSchema, data);
      const collection = parsed.MediaListCollection;
      if (!collection) break;
      for (const group of collection.lists) {
        if (!group.isCustomList) continue;
        const existing = merged.get(group.name);
        if (existing) {
          const seen = new Set(existing.entries.map((entry) => entry.id));
          for (const entry of group.entries) {
            if (!seen.has(entry.id)) existing.entries.push(entry);
          }
        } else {
          merged.set(group.name, { ...group, entries: [...group.entries] });
        }
      }
      if (!collection.hasNextChunk) break;
    }
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return [];
    throw error;
  }

  return [...merged.values()]
    .filter((group) => group.entries.length > 0)
    .sort((a, b) => b.entries.length - a.entries.length || a.name.localeCompare(b.name));
}

const USER_FAVOURITES_PAGE_QUERY = `
  query UserFavouritesPage($name: String, $page: Int) {
    User(name: $name) {
      favourites {
        anime(page: $page, perPage: 25) {
          pageInfo { total hasNextPage }
          nodes { ${MEDIA_CARD_FIELDS} }
        }
        manga(page: $page, perPage: 25) {
          pageInfo { total hasNextPage }
          nodes { ${MEDIA_CARD_FIELDS} }
        }
        characters(page: $page, perPage: 25) {
          pageInfo { total hasNextPage }
          nodes { id name { full native } image { medium large } favourites }
        }
        staff(page: $page, perPage: 25) {
          pageInfo { total hasNextPage }
          nodes { id name { full native } image { medium large } favourites }
        }
        studios(page: $page, perPage: 25) {
          pageInfo { total hasNextPage }
          nodes { id name isAnimationStudio favourites }
        }
      }
    }
  }
`;

export interface UserFavouritesPage {
  anime: Media[];
  manga: Media[];
  characters: SearchPerson[];
  staff: SearchPerson[];
  studios: SearchStudio[];
  hasNextPage: boolean;
}

/** One page of a user's favourites across all five groups, in lockstep. */
export async function getUserFavouritesPage(
  name: string,
  page: number,
): Promise<UserFavouritesPage | null> {
  "use cache: remote";
  const key = normalizeUserName(name);
  if (!key) return null;
  const currentPage = Number.isSafeInteger(page) && page > 0 ? page : 1;
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.userFavouritesPage(key, currentPage));
  cacheLife("detail");

  try {
    const data = await anilistFetch<unknown>(USER_FAVOURITES_PAGE_QUERY, {
      name: key,
      page: currentPage,
    });
    const parsed = parseAniList(userFavouritesPageResponseSchema, data);
    const favourites = parsed.User?.favourites;
    if (!favourites) return null;
    return {
      anime: trimCardList(favourites.anime.nodes),
      manga: trimCardList(favourites.manga.nodes),
      characters: favourites.characters.nodes,
      staff: favourites.staff.nodes,
      studios: favourites.studios.nodes,
      hasNextPage:
        favourites.anime.pageInfo.hasNextPage ||
        favourites.manga.pageInfo.hasNextPage ||
        favourites.characters.pageInfo.hasNextPage ||
        favourites.staff.pageInfo.hasNextPage ||
        favourites.studios.pageInfo.hasNextPage,
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return null;
    throw error;
  }
}

const ENTITY_MEDIA_FIELDS = `
  id
  type
  title { romaji english userPreferred }
  coverImage { large medium color }
  format
  seasonYear
  averageScore
`;

function isAnimeEntity(edge: { node: EntityMedia }): boolean {
  return edge.node.type === "ANIME";
}

const STAFF_PROFILE_QUERY = `
  query StaffProfile($id: Int) {
    Staff(id: $id) {
      id
      name { full native }
      image { large medium }
      description(asHtml: true)
      languageV2
      primaryOccupations
      gender
      dateOfBirth { year month day }
      dateOfDeath { year month day }
      age
      yearsActive
      homeTown
      bloodType
      height { initial { metric imperial } min { metric imperial } max { metric imperial } }
      favourites
      siteUrl
      staffMedia(sort: [POPULARITY_DESC], page: 1, perPage: 24) {
        edges {
          staffRole
          node { ${ENTITY_MEDIA_FIELDS} }
        }
      }
      characterMedia(sort: [POPULARITY_DESC], page: 1, perPage: 24) {
        edges {
          characters { id name { full } }
          node { ${ENTITY_MEDIA_FIELDS} }
        }
      }
    }
  }
`;

const CHARACTER_PROFILE_QUERY = `
  query CharacterProfile($id: Int) {
    Character(id: $id) {
      id
      name { full native alternative }
      image { large medium }
      description(asHtml: true)
      gender
      dateOfBirth { year month day }
      age
      bloodType
      height { initial { metric imperial } min { metric imperial } max { metric imperial } }
      favourites
      siteUrl
      media(sort: [POPULARITY_DESC], page: 1, perPage: 24) {
        edges {
          characterRole
          voiceActors(language: JAPANESE) { id name { full } }
          voiceActorsEnglish: voiceActors(language: ENGLISH) { id name { full } }
          node { ${ENTITY_MEDIA_FIELDS} }
        }
      }
    }
  }
`;

const STUDIO_PROFILE_QUERY = `
  query StudioProfile($id: Int, $page: Int, $sort: [MediaSort], $isMain: Boolean) {
    Studio(id: $id) {
      id
      name
      isAnimationStudio
      favourites
      siteUrl
      media(page: $page, perPage: 24, sort: $sort, isMain: $isMain) {
        pageInfo { total hasNextPage }
        edges {
          isMainStudio
          node { ${ENTITY_MEDIA_FIELDS} }
        }
      }
    }
  }
`;

export async function getStaffProfile(id: number): Promise<StaffProfile | null> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.staffProfile(id));
  cacheLife("detail");

  const data = await anilistFetch<unknown>(STAFF_PROFILE_QUERY, { id });
  const parsed = parseAniList(staffProfileResponseSchema, data);
  const staff = parsed.Staff;
  if (!staff) return null;

  const { staffMedia, characterMedia, ...profile } = staff;
  return {
    ...profile,
    // Manga credits belong on the profile too; voice roles are anime-only.
    staffMedia: staffMedia.edges,
    characterMedia: characterMedia.edges.filter(isAnimeEntity),
  };
}

export async function getCharacterProfile(id: number): Promise<CharacterProfile | null> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.characterProfile(id));
  cacheLife("detail");

  const data = await anilistFetch<unknown>(CHARACTER_PROFILE_QUERY, { id });
  const parsed = parseAniList(characterProfileResponseSchema, data);
  const character = parsed.Character;
  if (!character) return null;

  const { media, ...profile } = character;
  return {
    ...profile,
    appearances: media.edges,
  };
}

export async function getStudioProfile(
  id: number,
  params: StudioParams = { sort: "popular", page: 1, all: false },
): Promise<StudioProfile | null> {
  "use cache: remote";
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.studioProfile(id),
    ANIME_CACHE.studioMedia(id, params.sort, params.page, params.all),
  );
  cacheLife("detail");

  const data = await anilistFetch<unknown>(STUDIO_PROFILE_QUERY, {
    id,
    page: params.page,
    sort: [studioSortToApi(params.sort)],
    isMain: params.all ? undefined : true,
  });
  const parsed = parseAniList(studioProfileResponseSchema, data);
  const studio = parsed.Studio;
  if (!studio) return null;

  const { media, ...profile } = studio;
  return {
    ...profile,
    productions: media.edges.filter(isAnimeEntity),
    productionPageInfo: media.pageInfo,
  };
}

const AIRING_DAY_QUERY = `
  query AiringDay($start: Int, $end: Int, $page: Int) {
    Page(page: $page, perPage: 50) {
      pageInfo {
        hasNextPage
        total
      }
      airingSchedules(airingAt_greater: $start, airingAt_lesser: $end, sort: [TIME]) {
        episode
        airingAt
        media {
          ${AIRING_MEDIA_FIELDS}
          externalLinks { url site type icon color }
        }
      }
    }
  }
`;

// NOTE: AniList's `pageInfo.total` for airingSchedules is unreliable (returns a
// capped 5000 for single-day windows), so day counts are derived by fetching a
// week's schedules once and bucketing by day in getAiringWeek.

// 10 pages = 500 schedules/week. Measured weeks are well under that (a sample
// week was 109), while the old 6-page (300) cap was the first thing a busy
// season could hit. If even 500 is exceeded, getAiringWeek re-fetches the
// selected day on its own so the visible timeline is complete.
const MAX_AIRING_PAGES = 10;
const AIRING_PARALLEL_PAGES = 2;
const MAX_AIRING_DAY_PAGES = 6;

interface AiringPageData {
  items: AiringScheduleNode[];
  hasNextPage: boolean;
}

async function fetchAiringPage(start: number, end: number, page: number): Promise<AiringPageData> {
  const data = await anilistFetch<unknown>(AIRING_DAY_QUERY, { start, end, page });
  const parsed = parseAniList(airingDayResponseSchema, data);
  return {
    items: compact(parsed.Page.airingSchedules),
    hasNextPage: parsed.Page.pageInfo.hasNextPage,
  };
}

interface AiringWeekItems {
  items: AiringScheduleNode[];
  truncated: boolean;
}

/** All schedules across [start, end) — used to derive accurate per-day counts. */
export async function getAiringWeekItems(start: number, end: number): Promise<AiringWeekItems> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.airingWeekItems(start));
  cacheLife("airing");

  const allSchedules: AiringScheduleNode[] = [];

  // Fetch page 1 first so a quiet week costs a single request, then fetch any
  // remaining pages in bounded parallel waves. The fetch client already caps
  // concurrency, so Promise.all can't fan out past that limit.
  const first = await fetchAiringPage(start, end, 1);
  allSchedules.push(...first.items);

  let page = 2;
  let hasNextPage = first.hasNextPage;

  while (hasNextPage && page <= MAX_AIRING_PAGES) {
    const waveSize = Math.min(AIRING_PARALLEL_PAGES, MAX_AIRING_PAGES - page + 1);
    const pages = Array.from({ length: waveSize }, (_, i) => page + i);
    const results = await Promise.all(pages.map((p) => fetchAiringPage(start, end, p)));

    for (const data of results) allSchedules.push(...data.items);
    const lastPage = results[results.length - 1];
    if (!lastPage) break;
    hasNextPage = lastPage.hasNextPage;
    page += waveSize;
  }

  // The cap is a deliberate origin-budget tradeoff, but a silently truncated
  // week undercounts every day rail. Leave a trace when it actually bites.
  if (hasNextPage) {
    console.warn(
      `[airing] week ${start}..${end} hit MAX_AIRING_PAGES (${MAX_AIRING_PAGES}); day counts are truncated`,
    );
  }

  return { items: allSchedules, truncated: hasNextPage };
}

/**
 * Complete selected-day fetch used only when the week response was capped.
 * This keeps the visible timeline correct even if the week counts are short.
 */
export async function getAiringDayItems(start: number, end: number): Promise<AiringScheduleNode[]> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.airingDayItems(start));
  cacheLife("airing");

  const items: AiringScheduleNode[] = [];
  let page = 1;
  let hasNextPage = true;

  while (hasNextPage && page <= MAX_AIRING_DAY_PAGES) {
    const data = await fetchAiringPage(start, end, page);
    items.push(...data.items);
    hasNextPage = data.hasNextPage;
    page += 1;
  }

  if (hasNextPage) {
    console.warn(
      `[airing] day ${start}..${end} hit MAX_AIRING_DAY_PAGES (${MAX_AIRING_DAY_PAGES}); timeline is truncated`,
    );
  }

  return items;
}

/**
 * The seven-day rail shown above the schedule, plus every schedule in that
 * window bucketed per local day. The window is anchored at the visitor's today
 * (so TODAY stays in reach) unless the selected day is more than a week out —
 * or in the past — in which case the selection anchors it. Because the window
 * always contains the selected day, day switches can slice this data
 * client-side instead of re-fetching.
 */
export async function getAiringWeek(
  day: string,
  offsetMinutes: number | undefined,
  // The visitor's "today", resolved by the caller. It must stay required: a
  // `'use cache'` body may not read the clock, and a default parameter would
  // read it at call time anyway (and feed the cache key), so a cached week
  // could keep anchoring on the day it was first computed.
  today: string,
): Promise<{
  days: { day: string; count: number }[];
  schedules: Record<string, AiringScheduleNode[]>;
}> {
  "use cache: remote";
  // The *derived* slice is cached, not just the raw week it is built from: the
  // day bucketing and the per-day counts depend on the visitor offset, so
  // recomputing them per request was this file's one read outside the contract.
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.airingWeek(day, offsetMinutes ?? -1));
  cacheLife("airing");

  const safeOffset = normalizeOffset(offsetMinutes);
  // ISO dates compare lexicographically = chronologically.
  const anchor = day >= today && day <= addDays(today, 6) ? today : day;
  const days = Array.from({ length: 7 }, (_, i) => addDays(anchor, i));

  const bounds = getAiringDayBounds(anchor, safeOffset);
  if (!bounds) {
    return { days: days.map((d) => ({ day: d, count: 0 })), schedules: {} };
  }

  const { items: weekItems, truncated } = await getAiringWeekItems(
    bounds.start,
    bounds.start + 86400 * 7,
  );

  const counts = new Array<number>(7).fill(0);
  const schedules: Record<string, AiringScheduleNode[]> = {};
  for (const s of weekItems) {
    // Match the zone the window was fetched in: a visitor offset when known,
    // otherwise the runtime's zone (see calendarDayFromEpochLocal).
    const dayStr =
      safeOffset === undefined
        ? calendarDayFromEpochLocal(s.airingAt)
        : calendarDayFromEpoch(s.airingAt, safeOffset);
    const idx = days.indexOf(dayStr);
    if (idx >= 0) counts[idx] = (counts[idx] ?? 0) + 1;
    (schedules[dayStr] ??= []).push(s);
  }

  if (truncated) {
    // The week cap only affects the counts; the selected day is the part the
    // reader actually sees, so fetch it separately rather than render a
    // silently incomplete timeline.
    const selectedBounds = getAiringDayBounds(day, safeOffset);
    if (selectedBounds) {
      const selectedIndex = days.indexOf(day);
      const daySchedules = await getAiringDayItems(selectedBounds.start, selectedBounds.end);
      if (selectedIndex >= 0) counts[selectedIndex] = daySchedules.length;
      schedules[day] = daySchedules;
    }
  }

  for (const d of days) schedules[d] ??= [];

  return {
    days: days.map((d, i) => ({ day: d, count: counts[i] ?? 0 })),
    schedules,
  };
}
