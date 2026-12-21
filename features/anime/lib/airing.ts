import {
  SECONDS_PER_DAY,
  addDays,
  epochSecondsForDayStart,
  formatLocalDay,
  isValidCalendarDay,
  normalizeOffset,
  todayInOffset,
} from "@/lib/date";

import { FILTER_ADULT_GENRES } from "./filter-constants";

import type { AiringScheduleNode, VisibleAiringSchedule } from "@/features/anime/types/anime";

/**
 * Day windows and offset handling for the airing schedule.
 *
 * All calendar arithmetic lives in `lib/date`; what remains here is the airing
 * domain itself — turning a URL day plus a visitor offset into a fetchable
 * [start, end) window, and the context every airing render needs.
 */

export interface AiringContext {
  /** The selected calendar day (YYYY-MM-DD). */
  day: string;
  /** The visitor's today, resolved once so cached reads never capture it. */
  today: string;
  /** Validated minutes east of UTC, or undefined when unknown. */
  offsetMinutes?: number | undefined;
  /** The offset with a stable fallback for arithmetic. */
  offset: number;
}

/** Resolve the selected day and validated timezone once for an airing render. */
export function createAiringContext(day: string, offsetMinutes?: number): AiringContext {
  const offset = normalizeOffset(offsetMinutes);
  return {
    day,
    today: todayInOffset(offset),
    offsetMinutes: offset,
    offset: offset ?? 0,
  };
}

/** Parse and validate the offset carried by an airing URL. */
export function parseAiringOffset(value: string | undefined): number | undefined {
  if (value === undefined || value.trim() === "") return undefined;
  return normalizeOffset(Number(value));
}

/**
 * Maps a `YYYY-MM-DD` calendar day to a [start, end) Unix-second window.
 *
 * `offsetMinutes` (minutes east of UTC, sent by the client) anchors the window
 * to the *visitor's* local midnight instead of the server process's timezone —
 * the server runs UTC in production, so parsing `${day}T00:00:00` as local time
 * previously fetched the wrong day for every non-UTC visitor.
 */
export function getAiringDayBounds(
  day: string,
  offsetMinutes?: number,
): { start: number; end: number } | null {
  if (!isValidCalendarDay(day)) return null;

  const offset = normalizeOffset(offsetMinutes);

  if (offset !== undefined) {
    const start = epochSecondsForDayStart(day, offset);
    return start === null ? null : { start, end: start + SECONDS_PER_DAY };
  }

  // No offset provided: fall back to server-local midnight, and reject a day
  // that does not round-trip through that zone.
  const parsed = new Date(`${day}T00:00:00`);
  if (!Number.isFinite(parsed.getTime()) || formatLocalDay(parsed) !== day) return null;

  const start = Math.floor(parsed.getTime() / 1000);
  if (!Number.isSafeInteger(start)) return null;
  return { start, end: start + SECONDS_PER_DAY };
}

/**
 * Resolve /airing searchParams to plain feature values at the page boundary.
 *
 * Legacy `?day=` query URLs redirect to the `/airing/[day]` path form; this
 * stays to honor old shared links.
 */
export function parseAiringParams(sp: { [key: string]: string | string[] | undefined }): {
  day: string | undefined;
  offsetMinutes: number | undefined;
} {
  const rawDay = sp["day"];
  const day = typeof rawDay === "string" && isValidCalendarDay(rawDay) ? rawDay : undefined;
  const offsetMinutes =
    typeof sp["offset"] === "string" ? parseAiringOffset(sp["offset"]) : undefined;

  return { day, offsetMinutes };
}

/** The Tonight shelf shows six rows; ship a small buffer for episodes passing. */
export const HOME_TONIGHT_LIMIT = 12;

/**
 * Slice the hourly home schedule feed down to entries the Tonight section can
 * still display. The client only renders the next six upcoming rows, so the
 * rest of the 24-hour feed should not travel in the RSC payload.
 */
export function selectUpcomingSchedules<T extends { airingAt: number }>(
  schedules: readonly T[],
  nowSeconds: number,
  limit: number,
): T[] {
  return schedules
    .filter((schedule) => schedule.airingAt > nowSeconds)
    .sort((a, b) => a.airingAt - b.airingAt)
    .slice(0, limit);
}

export const AIRING_FORMAT_FILTERS = [
  "ALL",
  "TV",
  "TV_SHORT",
  "MOVIE",
  "OVA",
  "ONA",
  "SPECIAL",
] as const;

export type AiringFormatFilter = (typeof AIRING_FORMAT_FILTERS)[number];

/** Genres the airing shelf treats as adult and leaves out of its rows and counts. */
export function isAdultAiringGenres(genres: readonly string[] | undefined): boolean {
  return (
    genres?.some((genre) => (FILTER_ADULT_GENRES as readonly string[]).includes(genre)) ?? false
  );
}

/** The single row filter shared by the timeline and its hour links. */
export function getVisibleAiringSchedules(
  schedules: AiringScheduleNode[],
  formatFilter: AiringFormatFilter,
): VisibleAiringSchedule[] {
  return schedules.filter((schedule): schedule is VisibleAiringSchedule => {
    if (!schedule.media || isAdultAiringGenres(schedule.media.genres)) return false;
    return formatFilter === "ALL" || schedule.media.format === formatFilter;
  });
}

/** `?format=` on the day page; unknown values fall back to ALL (no reload loop). */
export function parseAiringFormat(value: string | string[] | undefined): AiringFormatFilter {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim().toUpperCase();
  return (AIRING_FORMAT_FILTERS as readonly string[]).includes(raw ?? "")
    ? (raw as AiringFormatFilter)
    : "ALL";
}

/** Validate the `[day]` path segment of `/airing/[day]`. */
export function parseDayParam(value: string | undefined): string | undefined {
  return typeof value === "string" && isValidCalendarDay(value) ? value : undefined;
}

/** Airing pages only need a small window around today; older links become today. */
export const AIRING_DAY_WINDOW_DAYS = 30;

export function isAiringDayWithinWindow(day: string, today: string): boolean {
  if (!isValidCalendarDay(day) || !isValidCalendarDay(today)) return false;
  return (
    day >= addDays(today, -AIRING_DAY_WINDOW_DAYS) && day <= addDays(today, AIRING_DAY_WINDOW_DAYS)
  );
}
