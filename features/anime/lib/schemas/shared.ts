import "@/lib/arktype.config";
import { type } from "arktype";

import { AniListError } from "@/lib/anilist-errors";

import { FILTER_FORMATS, FILTER_STATUSES } from "../filter-core";
import { SEASONS } from "../season";

import type {
  FuzzyDate,
  HeightInfo,
  HeightValue,
  MediaCountry,
  MediaFormat,
  MediaSeason,
  MediaStatus,
  MediaType,
  Studio,
} from "../../types/anime";

export const optionalString = type("string | null").pipe((value) => value ?? undefined);

export const optionalNumber = type("number | null").pipe((value) => value ?? undefined);

export const optionalBoolean = type("boolean | null").pipe((value) => value ?? undefined);

export const pageInfo = type({
  total: "number.integer >= 0",
  hasNextPage: "boolean",
});

// Manga entries share the Media object but add MANGA/NOVEL/ONE_SHOT formats.
// The browse filter whitelist stays anime-only; this one validates responses.
const MEDIA_FORMATS: readonly string[] = [...FILTER_FORMATS, "MANGA", "NOVEL", "ONE_SHOT"];

export const mediaType = type("string | null").pipe((value): MediaType | undefined => {
  if (value === null) return undefined;
  return value === "ANIME" || value === "MANGA" ? value : undefined;
});

export const mediaCountry = type("string | null").pipe((value): MediaCountry | undefined => {
  if (value === null) return undefined;
  return value === "JP" || value === "KR" || value === "CN" || value === "TW" ? value : undefined;
});

export const mediaFormat = type("string | null").pipe((value): MediaFormat | undefined => {
  if (value === null) return undefined;
  return MEDIA_FORMATS.includes(value) ? (value as MediaFormat) : undefined;
});

export const mediaStatus = type("string | null").pipe((value): MediaStatus | undefined => {
  if (value === null) return undefined;
  return (FILTER_STATUSES as readonly string[]).includes(value)
    ? (value as MediaStatus)
    : undefined;
});

export const mediaSeason = type("string | null").pipe((value): MediaSeason | undefined => {
  if (value === null) return undefined;
  return (SEASONS as readonly string[]).includes(value) ? (value as MediaSeason) : undefined;
});

export const title = type({
  "romaji?": optionalString,
  "english?": optionalString,
  "native?": optionalString,
  "userPreferred?": optionalString,
})
  .or("null")
  .pipe((value) => value ?? {});

export const cover = type({
  "extraLarge?": optionalString,
  "large?": optionalString,
  "medium?": optionalString,
  "color?": optionalString,
})
  .or("null")
  .pipe((value) => value ?? {});

export const studio = type({
  id: "number.integer",
  name: "string",
  "siteUrl?": optionalString,
});

export const studios = type({
  nodes: studio
    .array()
    .or("null")
    .pipe((value) => value ?? []),
})
  .or("null")
  .pipe((value): { nodes: Studio[] } | undefined => value ?? undefined);

export const fuzzyDate = type({
  "year?": optionalNumber,
  "month?": optionalNumber,
  "day?": optionalNumber,
})
  .or("null")
  .pipe((value): FuzzyDate | undefined => value ?? undefined);

export const heightValue = type({
  "metric?": optionalNumber,
  "imperial?": optionalString,
})
  .or("null")
  .pipe((value): HeightValue | undefined => value ?? undefined);

export const heightInfo = type({
  "initial?": heightValue,
  "min?": heightValue,
  "max?": heightValue,
})
  .or("null")
  .pipe((value): HeightInfo | undefined => value ?? undefined);

export const personName = type({
  full: type("string | null").pipe((value) => value ?? "Unknown"),
  "native?": optionalString,
})
  .or("null")
  .pipe((value) => value ?? { full: "Unknown" });

export const searchPerson = type({
  id: "number.integer",
  name: personName,
  image: type({ "medium?": optionalString, "large?": optionalString })
    .or("null")
    .pipe((value) => value ?? {}),
  "favourites?": optionalNumber,
});

export const searchStudio = type({
  id: "number.integer",
  name: "string",
  isAnimationStudio: "boolean",
  "favourites?": optionalNumber,
});

export function parseAniList<T>(schema: (data: unknown) => T | type.errors, value: unknown): T {
  const result = schema(value);
  if (result instanceof type.errors) {
    throw new AniListError("AniList returned an unexpected response shape", "graphql");
  }
  return result;
}
