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
import { compact, compactEdges, compactRecommendations } from "./lib/anime-nodes";
import {
  airingDayResponseSchema,
  animePageBatchResponseSchema,
  browseResponseSchema,
  homeFeedResponseSchema,
  parseAniList,
} from "./lib/anime-schemas";
import { getCollectionConfig } from "./lib/collection-config";
import { buildFilterHash } from "./lib/filter-core";

import type {
  AnimeCollection,
  AnimeFilters,
  Media,
  MediaSeason,
  CharacterEdge,
  StaffEdge,
  RelationEdge,
  RecommendationNode,
  AiringScheduleNode,
} from "./types/anime";

const MEDIA_SUMMARY_FIELDS = `
  id
  title { romaji english userPreferred }
  coverImage { extraLarge large medium color }
  bannerImage
  averageScore
  popularity
  format
  episodes
  status
  season
  seasonYear
  genres
`;

const MEDIA_CARD_FIELDS = `
  ${MEDIA_SUMMARY_FIELDS}
  description(asHtml: false)
  studios(isMain: true) { nodes { id name } }
`;

// Grid cards clamp the synopsis to three lines (~220 characters), so the full
// multi-KB description only inflates the cache entry and the RSC payload.
const CARD_SYNOPSIS_CHARS = 220;

function trimCardMedia(media: Media): Media {
  const description = media.description;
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
  if (!description || description.length <= HERO_SYNOPSIS_CHARS) return description;
  return `${description.slice(0, HERO_SYNOPSIS_CHARS).trimEnd()}…`;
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

const BROWSE_QUERY = `
  query BrowseCollection(
    $page: Int, $perPage: Int, $sort: [MediaSort], $season: MediaSeason, $seasonYear: Int,
    $status: MediaStatus, $statusIn: [MediaStatus], $formatIn: [MediaFormat],
    $genreIn: [String], $country: CountryCode, $search: String, $isAdult: Boolean
  ) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { hasNextPage total }
      media(
        type: ANIME
        sort: $sort
        season: $season
        seasonYear: $seasonYear
        status: $status
        status_in: $statusIn
        format_in: $formatIn
        genre_in: $genreIn
        countryOfOrigin: $country
        search: $search
        isAdult: $isAdult
      ) {
        ${MEDIA_CARD_FIELDS}
      }
    }
  }
`;

export async function getBrowseCollection(
  collection: AnimeCollection,
  filters: AnimeFilters,
  page: number,
  perPage = 25,
  currentSeason?: { season: MediaSeason; seasonYear: number },
) {
  "use cache: remote";
  const hash = buildFilterHash(filters);
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.browse(collection),
    ANIME_CACHE.browseCollection(collection, hash),
  );

  const config = getCollectionConfig(collection, currentSeason);
  cacheLife(config.cacheLife as Parameters<typeof cacheLife>[0]);

  const variables: Record<string, unknown> = {
    page,
    perPage,
    sort: config.sort,
    isAdult: filters.isAdult ?? false,
  };

  if (config.status && !filters.status?.length) variables["status"] = config.status;
  if (config.season) variables["season"] = config.season;
  if (config.seasonYear) variables["seasonYear"] = config.seasonYear;

  if (filters.genre?.length) variables["genreIn"] = filters.genre;
  if (filters.format?.length) variables["formatIn"] = filters.format;
  if (filters.status?.length) variables["statusIn"] = filters.status;
  if (filters.season) variables["season"] = filters.season;
  if (filters.year) variables["seasonYear"] = filters.year;
  if (filters.country) variables["country"] = filters.country;
  if (filters.search) variables["search"] = filters.search;

  const data = await anilistFetch<unknown>(BROWSE_QUERY, variables);
  const parsed = parseAniList(browseResponseSchema, data);

  return {
    items: trimCardList(parsed.Page.media),
    pageInfo: parsed.Page.pageInfo,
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
    airingSchedules: compact(parsed.airing.airingSchedules),
  };
}

/**
 * AniList's genre list is a closed set of nineteen values; it lives in
 * `lib/genres.ts` so components can import it without a server boundary.
 */

const HERO_FIELDS = `
  id
  title { romaji english native userPreferred }
  coverImage { extraLarge large color }
  bannerImage
  description(asHtml: false)
  averageScore
  meanScore
  popularity
  favourites
  format
  status
  episodes
  duration
  season
  seasonYear
  genres
  source
  studios(isMain: true) { nodes { id name siteUrl } }
  nextAiringEpisode { episode airingAt timeUntilAiring }
  # streamingEpisodes takes no perPage on AniList; the list is capped in JS.
  streamingEpisodes { title thumbnail url site }
  trailer { id site thumbnail }
  externalLinks { url site type icon color }
`;

const CHARACTERS_SUBFIELDS = `
  edges {
    role
    voiceActors(language: JAPANESE) { id name { full } image { medium } }
    node { id name { full } image { medium } }
  }
`;

const STAFF_SUBFIELDS = `
  edges { role node { id name { full } image { medium } } }
`;

// Relations render as a compact list: cover, title, relation type. Shipping
// MEDIA_SUMMARY_FIELDS there cost ~49 KB on a long-running series.
const RELATION_MEDIA_FIELDS = `
  id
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
    mediaRecommendation {
      ${MEDIA_SUMMARY_FIELDS}
    }
  }
`;

const AIRING_SCHEDULE_SUBFIELDS = `
  nodes { episode airingAt }
`;

const ANIME_PAGE_BATCH_QUERY = `
  query AnimePageBatch($id: Int) {
    Media(id: $id, type: ANIME) {
      ${HERO_FIELDS}
      characters(page: 1, perPage: 8, sort: [ROLE, RELEVANCE]) {
        ${CHARACTERS_SUBFIELDS}
      }
      staff(page: 1, perPage: 6) {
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
  );
  cacheLife("detail");

  const empty: AnimePageBatch = {
    media: null,
    characters: [],
    staff: [],
    relations: [],
    recommendations: [],
    airingSchedule: [],
  };

  try {
    const data = await anilistFetch<unknown>(ANIME_PAGE_BATCH_QUERY, { id });
    const parsed = parseAniList(animePageBatchResponseSchema, data);
    const m = parsed.Media;
    if (!m) return empty;
    const media = withEpisodeLimit(m);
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
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return empty;
    throw error;
  }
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
