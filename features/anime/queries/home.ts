import "server-only";
import { cacheTag, cacheLife } from "next/cache";

import { anilistFetch } from "@/lib/anilist";

import { ANIME_CACHE } from "../anime-cache";
import { compact } from "../lib/anime-nodes";
import { homeFeedResponseSchema, parseAniList } from "../lib/anime-schemas";
import { MEDIA_CARD_FIELDS, trimCardList, AIRING_MEDIA_FIELDS } from "./shared";

import type { AiringScheduleNode, Media, MediaSeason, Review } from "../types/anime";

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
