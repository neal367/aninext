import "server-only";
import { cacheTag, cacheLife } from "next/cache";

import { AniListError } from "@/lib/anilist-errors";
import { sourceErrorInfo, type SourceErrorInfo } from "@/lib/source-error";

import { ANIME_CACHE } from "../anime-cache";
import { downsampleProgression } from "../lib/airing-progression";
import { compact, compactEdges, compactRecommendations } from "../lib/anime-nodes";
import {
  mangaPageBatchResponseSchema,
  mediaCastResponseSchema,
  mediaEpisodesResponseSchema,
  mediaHeaderResponseSchema,
  animeCalendarResponseSchema,
  animePageBatchResponseSchema,
} from "../lib/anime-schemas";
import { stripHtml } from "../lib/media-helpers";
import {
  MEDIA_SECTION_HEADER_FIELDS,
  MEDIA_SUMMARY_FIELDS,
  RELATIONS_SUBFIELDS,
  readAniList,
} from "./shared";

import type {
  AiringScheduleNode,
  CharacterEdge,
  Media,
  MediaType,
  RecommendationNode,
  RelationEdge,
  Review,
  StaffEdge,
} from "../types/anime";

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
    vaJAPANESE: voiceActors(language: JAPANESE) { id name { full } image { large medium } }
    vaENGLISH: voiceActors(language: ENGLISH) { id name { full } image { large medium } }
    node { id name { full } image { large medium } }
  }
`;

const CAST_CHARACTERS_SUBFIELDS = `
  edges {
    role
    vaJAPANESE: voiceActors(language: JAPANESE) { id name { full } image { large medium } }
    vaENGLISH: voiceActors(language: ENGLISH) { id name { full } image { large medium } }
    vaKOREAN: voiceActors(language: KOREAN) { id name { full } image { large medium } }
    vaITALIAN: voiceActors(language: ITALIAN) { id name { full } image { large medium } }
    vaSPANISH: voiceActors(language: SPANISH) { id name { full } image { large medium } }
    vaPORTUGUESE: voiceActors(language: PORTUGUESE) { id name { full } image { large medium } }
    vaFRENCH: voiceActors(language: FRENCH) { id name { full } image { large medium } }
    vaGERMAN: voiceActors(language: GERMAN) { id name { full } image { large medium } }
    node { id name { full } image { large medium } }
  }
`;

const MEDIA_CAST_QUERY = `
  query MediaCast($id: Int, $page: Int, $type: MediaType) {
    Media(id: $id, type: $type) {
      ${MEDIA_SECTION_HEADER_FIELDS}
      characters(page: $page, perPage: 50, sort: [ROLE, RELEVANCE]) {
        pageInfo { total hasNextPage }
        ${CAST_CHARACTERS_SUBFIELDS}
      }
    }
  }
`;

/** One page of a title's full cast connection, past the detail batch's 25. */
export async function getMediaCast(
  id: number,
  mediaType: MediaType,
  page = 1,
): Promise<{
  media: Media | null;
  edges: CharacterEdge[];
  pageInfo: { total: number; hasNextPage: boolean };
}> {
  const currentPage = Number.isSafeInteger(page) && page > 0 ? page : 1;
  return getMediaCastCached(id, mediaType === "MANGA" ? "MANGA" : "ANIME", currentPage);
}

async function getMediaCastCached(
  id: number,
  mediaType: MediaType,
  currentPage: number,
): Promise<{
  media: Media | null;
  edges: CharacterEdge[];
  pageInfo: { total: number; hasNextPage: boolean };
}> {
  "use cache: remote";
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.detail(id),
    ANIME_CACHE.characters(id),
    ANIME_CACHE.mediaCast(id, currentPage),
  );
  cacheLife("detail");

  try {
    const parsed = await readAniList(mediaCastResponseSchema, MEDIA_CAST_QUERY, {
      id,
      page: currentPage,
      type: mediaType,
    });

    return {
      media: parsed.Media,
      edges: parsed.Media ? compactEdges(parsed.Media.characters.edges) : [],
      pageInfo: parsed.Media?.characters.pageInfo ?? { total: 0, hasNextPage: false },
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) {
      return { media: null, edges: [], pageInfo: { total: 0, hasNextPage: false } };
    }
    throw error;
  }
}

const STAFF_SUBFIELDS = `
  edges { role node { id name { full } image { large medium } } }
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

interface AnimePageBatch {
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
    const parsed = await readAniList(animePageBatchResponseSchema, ANIME_PAGE_BATCH_QUERY, { id });
    const m = parsed.Media;
    if (!m) {
      cacheLife("detail");
      return empty;
    }
    // Volatility-aware lifetime: finished/cancelled titles are long-tail and
    // rarely change, so keep their batch for a day; airing titles keep 6h.
    if (m.status === "FINISHED" || m.status === "CANCELLED") {
      cacheLife("static");
    } else {
      cacheLife("detail");
    }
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
    if (error instanceof AniListError && error.status === 404) {
      cacheLife("detail");
      return empty;
    }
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

interface AnimeCalendar {
  media: Media;
  schedule: AiringScheduleNode[];
}

export async function getAnimeCalendar(
  id: number,
): Promise<AnimeCalendar | { error: SourceErrorInfo } | null> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.detail(id), ANIME_CACHE.subSection(id, "airing"));

  try {
    const parsed = await readAniList(animeCalendarResponseSchema, ANIME_CALENDAR_QUERY, { id });
    const media = parsed.Media;
    cacheLife("detail");
    if (!media) return null;

    return {
      media,
      schedule: compact(media.airingSchedule.nodes),
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) {
      cacheLife("detail");
      return null;
    }
    const info = sourceErrorInfo(error);
    if (!info) throw error;
    cacheLife({ stale: 30, revalidate: 60, expire: 300 });
    return { error: info };
  }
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

  const empty: MangaPageBatch = {
    media: null,
    characters: [],
    staff: [],
    relations: [],
    recommendations: [],
    reviews: [],
  };

  try {
    const parsed = await readAniList(mangaPageBatchResponseSchema, MANGA_PAGE_BATCH_QUERY, { id });
    const m = parsed.Media;
    if (!m) {
      cacheLife("detail");
      return empty;
    }
    if (m.status === "FINISHED" || m.status === "CANCELLED") {
      cacheLife("static");
    } else {
      cacheLife("detail");
    }
    return {
      media: withProgressionLimit(m),
      characters: compactEdges(m.characters.edges),
      staff: compactEdges(m.staff.edges),
      relations: compactEdges(m.relations.edges).slice(0, RELATIONS_LIMIT),
      recommendations: compactRecommendations(m.recommendations.nodes),
      reviews: compact(m.reviews.nodes),
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) {
      cacheLife("detail");
      return empty;
    }
    throw error;
  }
}

// Sub-pages (cast, reviews, episodes, watch order) and their metadata only
// need the title block, artwork, and synopsis. They used to reuse the full
// detail batch, which pulled trends, stats, cast, staff, relations, and
// recommendations just to render a 56px cover and heading.
const MEDIA_HEADER_QUERY = `
  query MediaHeader($id: Int, $type: MediaType) {
    Media(id: $id, type: $type) {
      id
      type
      title { romaji english native userPreferred }
      coverImage { extraLarge large medium color }
      bannerImage
      description(asHtml: true)
      format
      status
      episodes
      chapters
      volumes
      seasonYear
      startDate { year month day }
      genres
    }
  }
`;

export async function getMediaHeader(
  id: number,
  mediaType: MediaType = "ANIME",
): Promise<Media | null> {
  return getMediaHeaderCached(id, mediaType === "MANGA" ? "MANGA" : "ANIME");
}

async function getMediaHeaderCached(id: number, mediaType: MediaType): Promise<Media | null> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.detail(id));

  try {
    const media = (
      await readAniList(mediaHeaderResponseSchema, MEDIA_HEADER_QUERY, { id, type: mediaType })
    ).Media;
    if (media?.status === "FINISHED" || media?.status === "CANCELLED") {
      cacheLife("static");
    } else {
      cacheLife("detail");
    }
    return media;
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) {
      cacheLife("detail");
      return null;
    }
    throw error;
  }
}

const MEDIA_EPISODES_QUERY = `
  query MediaEpisodes($id: Int) {
    Media(id: $id, type: ANIME) {
      id
      title { romaji english userPreferred }
      coverImage { medium large }
      bannerImage
      status
      episodes
      nextAiringEpisode { episode airingAt timeUntilAiring }
      streamingEpisodes { title thumbnail url site }
      externalLinks { url site type icon color }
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

  try {
    const parsed = await readAniList(mediaEpisodesResponseSchema, MEDIA_EPISODES_QUERY, { id });
    return parsed.Media;
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return null;
    throw error;
  }
}
