import "server-only";
import { cacheTag, cacheLife } from "next/cache";

import { AniListError } from "@/lib/anilist-errors";
import { stableVariablesJson } from "@/lib/graphql-query";

import { ANIME_CACHE } from "../anime-cache";
import {
  browseByCharacterResponseSchema,
  browseByStudioResponseSchema,
  browseResponseSchema,
  browseVocabularyResponseSchema,
  sitemapBucketsResponseSchema,
} from "../lib/anime-schemas";
import { getCollectionConfig } from "../lib/collection-config";
import { buildFilterHash, formatsForMediaType, normalizeFilters } from "../lib/filter-core";
import { MEDIA_CARD_FIELDS, trimCardList, readAniList } from "./shared";

import type {
  AnimeFilters,
  BrowseCollection,
  ExternalLinkSourceOption,
  MediaSeason,
  MediaType,
  MediaTitle,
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

/**
 * Collapse filters that cannot affect the selected request shape before they
 * reach the remote-cache boundary. Entity catalogs only carry the id and sort;
 * manga has no `season` filter; type-invalid formats and tag rank without tags
 * are already dropped from the upstream variables.
 */
function effectiveBrowseFilters(filters: AnimeFilters, mediaType: MediaType): AnimeFilters {
  if (filters.characterId !== undefined) {
    return filters.sort
      ? { characterId: filters.characterId, sort: filters.sort }
      : { characterId: filters.characterId };
  }
  if (filters.studioId !== undefined) {
    return filters.sort
      ? { studioId: filters.studioId, sort: filters.sort }
      : { studioId: filters.studioId };
  }

  const effective: AnimeFilters = { ...filters };
  if (mediaType === "MANGA") delete effective.season;
  if (!effective.tag?.length) delete effective.tagRank;
  const formats = new Set(formatsForMediaType(mediaType));
  if (effective.format?.length) {
    const allowed = effective.format.filter((format) => formats.has(format));
    if (allowed.length) effective.format = allowed;
    else delete effective.format;
  }
  if (effective.formatExclude?.length) {
    const allowed = effective.formatExclude.filter((format) => formats.has(format));
    if (allowed.length) effective.formatExclude = allowed;
    else delete effective.formatExclude;
  }
  if (effective.search) effective.search = effective.search.toLowerCase();
  return effective;
}

function canonicalFiltersJson(filters: AnimeFilters): string {
  const canonical: Record<string, unknown> = { ...filters };
  for (const key of [
    "genre",
    "tag",
    "genreExclude",
    "tagExclude",
    "format",
    "status",
    "formatExclude",
    "statusExclude",
    "sources",
  ] as const) {
    const values = filters[key];
    if (values?.length) canonical[key] = [...values].sort();
    else delete canonical[key];
  }
  return stableVariablesJson(canonical);
}

export async function getBrowseCollection(
  collection: BrowseCollection,
  filters: AnimeFilters,
  page: number,
  perPage = 25,
  currentSeason?: { season: MediaSeason; seasonYear: number },
  mediaType: MediaType = "ANIME",
) {
  const safeMediaType = mediaType === "MANGA" ? "MANGA" : "ANIME";
  const safeFilters = normalizeFilters(filters);
  const effectiveFilters = effectiveBrowseFilters(safeFilters, safeMediaType);
  const safePage = Number.isSafeInteger(page) && page > 0 ? page : 1;
  const safePerPage = Number.isSafeInteger(perPage) && perPage > 0 ? Math.min(50, perPage) : 25;
  // Only the popular anime collection reads the request-resolved season.
  const usesConfigSeason = safeMediaType === "ANIME" && collection === "popular";
  const season = usesConfigSeason ? currentSeason?.season : undefined;
  const seasonYear = usesConfigSeason ? currentSeason?.seasonYear : undefined;
  return getBrowseCollectionCached(
    collection,
    canonicalFiltersJson(effectiveFilters),
    safePage,
    safePerPage,
    season,
    Number.isSafeInteger(seasonYear) ? seasonYear : undefined,
    safeMediaType,
  );
}

async function getBrowseCollectionCached(
  collection: BrowseCollection,
  filtersJson: string,
  page: number,
  perPage: number,
  season: MediaSeason | undefined,
  seasonYear: number | undefined,
  mediaType: MediaType,
) {
  "use cache: remote";
  const filters = JSON.parse(filtersJson) as AnimeFilters;
  const hash = buildFilterHash(filters);
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.browse(collection, mediaType),
    ANIME_CACHE.browseCollection(collection, hash, mediaType),
  );

  const currentSeason =
    season !== undefined && seasonYear !== undefined ? { season, seasonYear } : undefined;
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
      const parsed = await readAniList(browseByCharacterResponseSchema, BROWSE_BY_CHARACTER_QUERY, {
        id: filters.characterId,
        type: mediaType,
        page,
        perPage,
        sort: entitySort,
      });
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
      const parsed = await readAniList(browseByStudioResponseSchema, BROWSE_BY_STUDIO_QUERY, {
        id: filters.studioId,
        page,
        perPage,
        sort: entitySort,
      });
      const studio = parsed.Studio;
      return {
        // Studio.media has no type arg and mixes anime with manga. Filtering
        // after paging would make totals and pages lie, so keep the mixed
        // catalog and let each card follow its own media type.
        items: studio ? trimCardList(studio.media.nodes) : [],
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
  };
  // `isAdult: true` means "adult only" upstream. Omitting the argument
  // includes both kinds, which is what the "Include mature titles" switch
  // promises; disabled stays filtered to non-adult titles.
  if (filters.isAdult !== true) variables["isAdult"] = false;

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
  const startDateGreater: number[] = [];
  const startDateLesser: number[] = [];
  if (filters.decade !== undefined) {
    startDateGreater.push((filters.decade - 1) * 10_000 + 1231);
    startDateLesser.push((filters.decade + 10) * 10_000 + 101);
  }
  if (mediaType === "MANGA" && filters.year) {
    startDateGreater.push((filters.year - 1) * 10_000 + 1231);
    startDateLesser.push((filters.year + 1) * 10_000 + 101);
  }
  if (startDateGreater.length > 0) {
    const greater = Math.max(...startDateGreater);
    const lesser = Math.min(...startDateLesser);
    // Contradictory date bounds can never match a title; skip the origin call.
    if (greater >= lesser) return { items: [], pageInfo: { total: 0, hasNextPage: false } };
    variables["startDateGreater"] = greater;
    variables["startDateLesser"] = lesser;
  }

  // A free-text filter is user input too; keep it off the page-read reserve.
  const parsed = await readAniList(browseResponseSchema, BROWSE_QUERY, variables, {
    retries: 2,
    priority: filters.search ? "low" : "high",
  });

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
  const parsed = await readAniList(
    sitemapBucketsResponseSchema,
    SITEMAP_BUCKETS_QUERY,
    {},
    { retries: 1, priority: "low" },
  ).catch(() => null);
  if (!parsed) {
    cacheLife({ stale: 30, revalidate: 60, expire: 300 });
    return { anime: [], manga: [] };
  }
  cacheLife("static");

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

const BROWSE_VOCABULARY_QUERY = `
  query BrowseVocabulary {
    MediaTagCollection {
      name
      category
      isAdult
    }
    ExternalLinkSourceCollection {
      id
      site
      type
    }
  }
`;

export interface BrowseVocabulary {
  tags: TagOption[];
  providers: ExternalLinkSourceOption[];
}

/**
 * One batched read for the browse filter panel: tags plus streaming providers.
 * Previously each browse shell issued two separate origin calls; adults tags
 * stay out of the picker and only STREAMING sources become provider options.
 */
export async function getBrowseVocabulary(): Promise<BrowseVocabulary> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.tags, ANIME_CACHE.externalSources);
  cacheLife("static");

  const parsed = await readAniList(browseVocabularyResponseSchema, BROWSE_VOCABULARY_QUERY, {});

  return {
    tags: parsed.MediaTagCollection.filter((tag) => !tag.isAdult)
      .map((tag) => ({ name: tag.name, category: tag.category }))
      .sort((a, b) => a.name.localeCompare(b.name, "en")),
    providers: parsed.ExternalLinkSourceCollection.filter((source) => source.type === "STREAMING")
      .map((source) => ({ id: source.id, site: source.site }))
      .sort((a, b) => a.site.localeCompare(b.site, "en")),
  };
}
