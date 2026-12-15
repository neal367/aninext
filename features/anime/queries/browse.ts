import "server-only";
import { cacheTag, cacheLife } from "next/cache";

import { anilistFetch } from "@/lib/anilist";
import { AniListError } from "@/lib/anilist-errors";

import { ANIME_CACHE } from "../anime-cache";
import { compact } from "../lib/anime-nodes";
import {
  parseAniList,
  recommendationsResponseSchema,
  sourceLandingResponseSchema,
  browseByCharacterResponseSchema,
  browseByStudioResponseSchema,
  browseResponseSchema,
  countryLandingResponseSchema,
  externalLinkSourcesResponseSchema,
  formatLandingResponseSchema,
  genreLandingResponseSchema,
  seasonRankingsResponseSchema,
  sitemapBucketsResponseSchema,
  tagCollectionResponseSchema,
  birthdaysResponseSchema,
} from "../lib/anime-schemas";
import { getCollectionConfig } from "../lib/collection-config";
import { buildFilterHash, formatsForMediaType } from "../lib/filter-core";
import { seasonDateBounds, shiftSeason } from "../lib/season";
import { MEDIA_SUMMARY_FIELDS, MEDIA_CARD_FIELDS, trimCardList } from "./shared";

import type {
  AnimeFilters,
  BrowseCollection,
  ExternalLinkSourceOption,
  Media,
  MediaCountry,
  MediaFormat,
  MediaSeason,
  MediaSource,
  MediaTitle,
  MediaType,
  RecommendationPair,
  SearchPerson,
  TagOption,
} from "../types/anime";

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
    $statusNotIn: [MediaStatus], $formatNotIn: [MediaFormat],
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
        status_not_in: $statusNotIn
        format_in: $formatIn
        format_not_in: $formatNotIn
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
  if (filters.formatExclude?.length) {
    // The include list is already type-scoped; keep exclusions type-scoped too
    // so an anime URL carrying a manga format never sends it upstream.
    const allowed = new Set(formatsForMediaType(mediaType));
    const formats = filters.formatExclude.filter((format) => allowed.has(format));
    if (formats.length) variables["formatNotIn"] = formats;
  }
  if (filters.statusExclude?.length) variables["statusNotIn"] = filters.statusExclude;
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

// The sitemap only needs ids. Ten separate collection reads used to mean ten
// paced origin calls whenever this static route was regenerated; one request
// with aliases carries the same ids without competing with live page reads.
const SITEMAP_MEDIA_FIELDS = `
  id
  title { english romaji userPreferred }
`;

const SITEMAP_BUCKETS_QUERY = `
  query SitemapBuckets {
    animeTop100a: Page(page: 1, perPage: 50) {
      media(type: ANIME, sort: [SCORE_DESC], isAdult: false) { ${SITEMAP_MEDIA_FIELDS} }
    }
    animeTop100b: Page(page: 2, perPage: 50) {
      media(type: ANIME, sort: [SCORE_DESC], isAdult: false) { ${SITEMAP_MEDIA_FIELDS} }
    }
    animeAllTimePopular: Page(page: 1, perPage: 50) {
      media(type: ANIME, sort: [POPULARITY_DESC], isAdult: false) { ${SITEMAP_MEDIA_FIELDS} }
    }
    animeAllTimePopular2: Page(page: 2, perPage: 50) {
      media(type: ANIME, sort: [POPULARITY_DESC], isAdult: false) { ${SITEMAP_MEDIA_FIELDS} }
    }
    animeTrending: Page(page: 1, perPage: 50) {
      media(type: ANIME, sort: [TRENDING_DESC], isAdult: false) { ${SITEMAP_MEDIA_FIELDS} }
    }
    animeUpcoming: Page(page: 1, perPage: 50) {
      media(type: ANIME, status: NOT_YET_RELEASED, sort: [POPULARITY_DESC], isAdult: false) { ${SITEMAP_MEDIA_FIELDS} }
    }
    mangaPopular: Page(page: 1, perPage: 50) {
      media(type: MANGA, sort: [POPULARITY_DESC], isAdult: false) { ${SITEMAP_MEDIA_FIELDS} }
    }
    mangaTop: Page(page: 1, perPage: 50) {
      media(type: MANGA, sort: [SCORE_DESC], isAdult: false) { ${SITEMAP_MEDIA_FIELDS} }
    }
    mangaTrending: Page(page: 1, perPage: 50) {
      media(type: MANGA, sort: [TRENDING_DESC], isAdult: false) { ${SITEMAP_MEDIA_FIELDS} }
    }
    mangaNewest: Page(page: 1, perPage: 50) {
      media(type: MANGA, sort: [START_DATE_DESC], isAdult: false) { ${SITEMAP_MEDIA_FIELDS} }
    }
  }
`;

export interface SitemapMediaEntry {
  id: number;
  title: MediaTitle;
}

function dedupeSitemapMedia(entries: SitemapMediaEntry[]): SitemapMediaEntry[] {
  const seen = new Set<number>();
  return entries.filter((entry) => {
    if (seen.has(entry.id)) return false;
    seen.add(entry.id);
    return true;
  });
}

export async function getSitemapIdLists(): Promise<{
  anime: SitemapMediaEntry[];
  manga: SitemapMediaEntry[];
}> {
  "use cache: remote";
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.browse("top100"),
    ANIME_CACHE.browse("alltimepopular"),
    ANIME_CACHE.browse("trending"),
    ANIME_CACHE.browse("upcoming"),
    ANIME_CACHE.browse("popular", "MANGA"),
    ANIME_CACHE.browse("top100", "MANGA"),
    ANIME_CACHE.browse("trending", "MANGA"),
    ANIME_CACHE.browse("newest", "MANGA"),
  );

  // Crawler-triggered regeneration is background work; keep it behind live
  // page reads and don't spend a second retry on it. Catch inside the cached
  // boundary: a thrown error from a `"use cache"` function is logged by Next
  // with a digest during build even when the sitemap route catches it. The
  // failure branch uses a short lifetime so the next regeneration refills it.
  let data: unknown;
  try {
    data = await anilistFetch<unknown>(SITEMAP_BUCKETS_QUERY, {}, 1, "low");
  } catch {
    cacheLife({ stale: 30, revalidate: 60, expire: 300 });
    return { anime: [], manga: [] };
  }
  cacheLife("static");

  const parsed = parseAniList(sitemapBucketsResponseSchema, data);

  return {
    anime: dedupeSitemapMedia([
      ...parsed.animeTop100a.media,
      ...parsed.animeTop100b.media,
      ...parsed.animeAllTimePopular.media,
      ...parsed.animeAllTimePopular2.media,
      ...parsed.animeTrending.media,
      ...parsed.animeUpcoming.media,
    ]),
    manga: dedupeSitemapMedia([
      ...parsed.mangaPopular.media,
      ...parsed.mangaTop.media,
      ...parsed.mangaTrending.media,
      ...parsed.mangaNewest.media,
    ]),
  };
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
  cacheLife("static");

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
  cacheLife("static");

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
  cacheLife("static");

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
  cacheLife("static");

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
        # Recommendation rows only render id/type/title/cover/format. Asking
        # for the full list-media fields doubled this heavy query's payload.
        media {
          id type title { romaji english userPreferred } coverImage { medium color } format
        }
        mediaRecommendation {
          id type title { romaji english userPreferred } coverImage { medium color } format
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
  // Community recommendation pairs change slowly and the global query is one
  // of AniList's heaviest; refreshing hourly burned origin time for no gain.
  cacheLife("static");

  const variables: Record<string, unknown> = { page: currentPage };
  if (mediaId !== null) variables["mediaId"] = mediaId;
  const data = await anilistFetch<unknown>(RECOMMENDATIONS_QUERY, variables);
  const parsed = parseAniList(recommendationsResponseSchema, data);

  return { items: parsed.Page.recommendations, pageInfo: parsed.Page.pageInfo };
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
