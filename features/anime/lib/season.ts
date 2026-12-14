import { shiftToOffset } from "@/lib/date";

import type { MediaSeason } from "@/features/anime/types/anime";

export const SEASONS = [
  "WINTER",
  "SPRING",
  "SUMMER",
  "FALL",
] as const satisfies readonly MediaSeason[];

/**
 * Month/year of an instant in a timezone the caller controls.
 *
 * `new Date().getMonth()` reads the *runtime's* zone: UTC in a server process,
 * the visitor's own in the browser. That is why the seasonal page sent the
 * server's season but then overwrote it from the client a day either side of a
 * quarter boundary. Passing the visitor offset (the `tz_offset` cookie) makes
 * both sides agree.
 */
function getSeasonInfo(now: Date, offsetMinutes?: number) {
  if (typeof offsetMinutes !== "number" || !Number.isFinite(offsetMinutes)) {
    return { month: now.getMonth(), year: now.getFullYear() };
  }
  const shifted = shiftToOffset(now, offsetMinutes);
  return { month: shifted.getUTCMonth(), year: shifted.getUTCFullYear() };
}

export type Season = MediaSeason;

export function getCurrentSeason(
  offsetMinutes?: number,
  now: Date = new Date(),
): { season: Season; seasonYear: number } {
  const { month, year } = getSeasonInfo(now, offsetMinutes);
  const seasonIndex = Math.floor(month / 3);
  return { season: SEASONS[seasonIndex] ?? SEASONS[0], seasonYear: year };
}

/**
 * Canonicalise a season spelling from a URL.
 *
 * Season is written lowercase in URLs (`?season=summer`); AniList expects the
 * uppercase enum. Returning `undefined` for an unknown value keeps the caller's
 * "fall back to the current season" path.
 */
export function parseSeason(value: string | undefined): Season | undefined {
  if (!value) return undefined;
  const lower = value.trim().toLowerCase();
  return SEASONS.find((season) => season.toLowerCase() === lower);
}

/** Move a season forward or backward, crossing year boundaries. */
export function shiftSeason(
  season: Season,
  year: number,
  delta: number,
): { season: Season; seasonYear: number } {
  const index = SEASONS.indexOf(season);
  const absolute = year * 4 + index + delta;
  const seasonYear = Math.floor(absolute / 4);
  const nextIndex = ((absolute % 4) + 4) % 4;
  return { season: SEASONS[nextIndex] ?? SEASONS[0], seasonYear };
}

/**
 * FuzzyDateInt bounds for one season, for media types with no `seasonYear`
 * (manga). Mirrors the calendar-quarter mapping `getCurrentSeason` uses:
 * `greater` is the day before the season's first day, `lesser` the first
 * day after it (both exclusive upstream, hence the day-before/less-than
 * shape already used by browse year/decade bounds).
 */
export function seasonDateBounds(
  season: Season,
  year: number,
): { greater: number; lesser: number } {
  switch (season) {
    case "WINTER":
      return { greater: (year - 1) * 10_000 + 1231, lesser: year * 10_000 + 401 };
    case "SPRING":
      return { greater: year * 10_000 + 331, lesser: year * 10_000 + 701 };
    case "SUMMER":
      return { greater: year * 10_000 + 630, lesser: year * 10_000 + 1001 };
    case "FALL":
      return { greater: year * 10_000 + 930, lesser: (year + 1) * 10_000 + 101 };
  }
}

/** `FALL` → `Fall`. */
export function formatSeasonLabel(season: Season): string {
  return season.charAt(0) + season.slice(1).toLowerCase();
}
