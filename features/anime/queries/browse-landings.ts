import "server-only";
import { cacheTag, cacheLife } from "next/cache";

import { ANIME_CACHE } from "../anime-cache";
import {
  countryLandingResponseSchema,
  formatLandingResponseSchema,
  genreLandingResponseSchema,
  sourceLandingResponseSchema,
} from "../lib/anime-schemas";
import { MEDIA_CARD_FIELDS, trimCardList, readAniList } from "./shared";

import type { Media, MediaCountry, MediaFormat, MediaSource } from "../types/anime";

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

  const parsed = await readAniList(genreLandingResponseSchema, GENRE_LANDING_QUERY, { genre });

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

  const parsed = await readAniList(countryLandingResponseSchema, COUNTRY_LANDING_QUERY, {
    country,
  });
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

  const parsed = await readAniList(formatLandingResponseSchema, FORMAT_LANDING_QUERY, { format });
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

  const parsed = await readAniList(sourceLandingResponseSchema, SOURCE_LANDING_QUERY, { source });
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
  const parsed = await readAniList(formatLandingResponseSchema, DATE_WINDOW_LANDING_QUERY, {
    greater,
    lesser,
  });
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
