import "server-only";
import { cacheTag, cacheLife } from "next/cache";

import { ANIME_CACHE } from "../anime-cache";
import { compact } from "../lib/anime-nodes";
import {
  birthdaysResponseSchema,
  recommendationsResponseSchema,
  seasonRankingsResponseSchema,
} from "../lib/anime-schemas";
import { SEASONS, getCurrentSeason, seasonDateBounds, shiftSeason } from "../lib/season";
import { MEDIA_SUMMARY_FIELDS, trimCardList, readAniList } from "./shared";

import type {
  Media,
  MediaSeason,
  MediaType,
  RecommendationPair,
  SearchPerson,
} from "../types/anime";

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
  const safeMediaId =
    typeof mediaId === "number" && Number.isSafeInteger(mediaId) && mediaId > 0 ? mediaId : null;
  const currentPage = Number.isSafeInteger(page) && page > 0 ? page : 1;
  return getRecommendationsCached(safeMediaId, currentPage);
}

async function getRecommendationsCached(
  mediaId: number | null,
  currentPage: number,
): Promise<{ items: RecommendationPair[]; pageInfo: { total: number; hasNextPage: boolean } }> {
  "use cache: remote";
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.recommendations(mediaId, currentPage),
    ...(mediaId !== null ? [ANIME_CACHE.detail(mediaId)] : []),
  );
  // Community recommendation pairs change slowly and the global query is one
  // of AniList's heaviest; a daily refresh keeps them fresh without burning
  // origin time.
  cacheLife("static");

  const variables: Record<string, unknown> = { page: currentPage };
  if (mediaId !== null) variables["mediaId"] = mediaId;
  const parsed = await readAniList(recommendationsResponseSchema, RECOMMENDATIONS_QUERY, variables);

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
  const validSeason = (SEASONS as readonly string[]).includes(season);
  const validYear = Number.isSafeInteger(year) && year > 0;
  let safeSeason = season;
  let safeYear = year;
  if (!validSeason || !validYear) {
    const current = getCurrentSeason();
    if (!validSeason) safeSeason = current.season;
    if (!validYear) safeYear = current.seasonYear;
  }
  return getSeasonRankingsCached(safeSeason, safeYear, mediaType === "MANGA" ? "MANGA" : "ANIME");
}

async function getSeasonRankingsCached(
  season: MediaSeason,
  year: number,
  mediaType: MediaType,
): Promise<SeasonRankings> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.rankings(season, year, mediaType));
  cacheLife("home");

  const next = shiftSeason(season, year, 1);
  // Manga carries no seasonYear, so its "season" is a start-date window
  // (calendar quarters, matching getCurrentSeason) instead of enum args.
  const parsed =
    mediaType === "MANGA"
      ? await readAniList(seasonRankingsResponseSchema, MANGA_SEASON_RANKINGS_QUERY, {
          ratedGreater: seasonDateBounds(season, year).greater,
          ratedLesser: seasonDateBounds(season, year).lesser,
          nextGreater: seasonDateBounds(next.season, next.seasonYear).greater,
          nextLesser: seasonDateBounds(next.season, next.seasonYear).lesser,
        })
      : await readAniList(seasonRankingsResponseSchema, SEASON_RANKINGS_QUERY, {
          season,
          year,
          nextSeason: next.season,
          nextYear: next.seasonYear,
        });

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
        image { large medium }
      }
    }
    staff: Page(page: 1, perPage: 8) {
      staff(isBirthday: true) {
        id
        name { full }
        image { large medium }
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

  const parsed = await readAniList(birthdaysResponseSchema, BIRTHDAYS_QUERY, {});

  return {
    characters: compact(parsed.characters.characters),
    staff: compact(parsed.staff.staff),
  };
}
