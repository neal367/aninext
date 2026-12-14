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
