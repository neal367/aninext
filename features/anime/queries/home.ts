import "server-only";
import { cacheTag, cacheLife } from "next/cache";

import { ANIME_CACHE } from "../anime-cache";
import { isAdultAiringGenres } from "../lib/airing";
import { compact } from "../lib/anime-nodes";
import { homeFeedResponseSchema } from "../lib/anime-schemas";
import { MEDIA_CARD_FIELDS, MEDIA_SUMMARY_FIELDS, trimCardList, readAniList } from "./shared";

import type { AiringScheduleNode, Media, MediaSeason, Review } from "../types/anime";

// Timeline rows render only a tiny cover and title; the full card/airing field
// sets (descriptions, banners, streaming links) were pure payload weight.
const HOME_AIRING_MEDIA_FIELDS = `
  id
  title { romaji english userPreferred }
  coverImage { medium }
  genres
`;

// One request for the whole homepage feed. The sections used to make four
// separate calls (primary, secondary, top-100 preview, genres), which on a cold
// render meant four round trips paced 300ms apart by the rate limiter.
const HOME_FEED_QUERY = `
  query HomeFeed(
    $season: MediaSeason, $seasonYear: Int, $airingStart: Int, $airingEnd: Int
  ) {
    trending: Page(page: 1, perPage: 12) {
      media(type: ANIME, sort: [TRENDING_DESC], isAdult: false) {
        ${MEDIA_CARD_FIELDS}
      }
    }
    popular: Page(page: 1, perPage: 10) {
      media(type: ANIME, sort: [POPULARITY_DESC], season: $season, seasonYear: $seasonYear, isAdult: false) {
        ${MEDIA_CARD_FIELDS}
      }
    }
    upcoming: Page(page: 1, perPage: 8) {
      media(type: ANIME, status: NOT_YET_RELEASED, sort: [POPULARITY_DESC], isAdult: false) {
        ${MEDIA_SUMMARY_FIELDS}
      }
    }
    top100: Page(page: 1, perPage: 10) {
      media(type: ANIME, sort: [SCORE_DESC], isAdult: false) {
        ${MEDIA_SUMMARY_FIELDS}
      }
    }
    mangaTrending: Page(page: 1, perPage: 10) {
      media(type: MANGA, sort: [TRENDING_DESC], isAdult: false) {
        ${MEDIA_CARD_FIELDS}
      }
    }
    reviews: Page(page: 1, perPage: 6) {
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
    airing: Page(perPage: 50) {
      airingSchedules(airingAt_greater: $airingStart, airingAt_lesser: $airingEnd, sort: [TIME]) {
        episode
        airingAt
        media {
          ${HOME_AIRING_MEDIA_FIELDS}
        }
      }
    }
  }
`;

export interface HomeFeed {
  trending: Media[];
  popular: Media[];
  upcoming: Media[];
  top100: Media[];
  mangaTrending: Media[];
  reviews: Review[];
  airingSchedules: AiringScheduleNode[];
}

const HOME_BUCKET_MS = 3_600_000;

/**
 * Hourly bucket shared by every homepage section so they land on one cache
 * entry: the whole feed is a single upstream request instead of six, aligned
 * with the `home` profile's hourly refresh window.
 */
export function getHomeBucket(now = Date.now()): number {
  // "use cache" keys on arguments, so the bucket *is* part of the cache key;
  // rounding to the refresh window avoids creating a fresh entry (and origin
  // call) every few minutes. The value is epoch seconds, matching AniList's
  // airingAt.
  return Math.floor(now / HOME_BUCKET_MS) * (HOME_BUCKET_MS / 1000);
}

export async function getHomeFeed(
  bucket: number,
  // Resolved by the caller at request time. The season must be an argument,
  // not a clock read in here: a cached body would otherwise keep serving the
  // season that was current when the entry was first filled.
  currentSeason: { season: MediaSeason; seasonYear: number },
): Promise<HomeFeed> {
  // Flatten the object into primitive cache-key arguments so equivalent callers
  // (different object identity/key order) share one remote-cache entry.
  return getHomeFeedCached(bucket, currentSeason.season, currentSeason.seasonYear);
}

async function getHomeFeedCached(
  bucket: number,
  season: MediaSeason,
  seasonYear: number,
): Promise<HomeFeed> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.homeFeed);
  cacheLife("home");

  const parsed = await readAniList(homeFeedResponseSchema, HOME_FEED_QUERY, {
    season,
    seasonYear,
    airingStart: bucket,
    // Cover the bucket offset plus a full day so the client can still show the
    // next five upcoming airings near the end of an hourly window.
    airingEnd: bucket + 86_400,
  });

  return {
    trending: trimCardList(parsed.trending.media),
    popular: trimCardList(parsed.popular.media),
    upcoming: trimCardList(parsed.upcoming.media),
    top100: trimCardList(parsed.top100.media),
    mangaTrending: trimCardList(parsed.mangaTrending.media),
    reviews: parsed.reviews.reviews,
    airingSchedules: compact(parsed.airing.airingSchedules).filter(
      (schedule) => schedule.media != null && !isAdultAiringGenres(schedule.media.genres),
    ),
  };
}

/**
 * AniList's genre list is a closed set of nineteen values; it lives in
 * `lib/genres.ts` so components can import it without a server boundary.
 */
