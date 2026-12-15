/**
 * Calendar-day and UTC-offset arithmetic — the single home for it.
 *
 * Every conversion in this app works in whole calendar days (YYYY-MM-DD) and
 * whole minutes of UTC offset, because that is the only representation that is
 * stable across the server (UTC) and the visitor (any zone). The rules:
 *
 * - A "day" is always a YYYY-MM-DD string. ISO strings compare
 *   lexicographically, which is chronologically.
 * - A day is rendered from a Date's UTC fields, never its local ones, so the
 *   result cannot depend on where the code runs. `formatUtcDay` is the only
 *   place that builds the string.
 * - To read an instant in a visitor's zone, shift it by their offset and then
 *   read the UTC fields. `shiftToOffset` is the only place that shifts.
 *
 * AniList's offsets are whole minutes east of UTC (Bangkok +420, New York
 * -300, Kathmandu +330), and getTimezoneOffset() reports minutes *behind*
 * UTC, hence the inversion in `getLocalOffsetMinutes`.
 */

const MINUTES_PER_DAY = 1_440;

const pad2 = (value: number): string => String(value).padStart(2, "0");

/** Valid range of a real-world UTC offset, in minutes east of UTC. */
const MIN_UTC_OFFSET_MINUTES = -12 * 60;
const MAX_UTC_OFFSET_MINUTES = 14 * 60;

/** Whether a number can represent a real-world timezone offset. */
export function isValidUtcOffsetMinutes(offsetMinutes: number): boolean {
  return (
    Number.isInteger(offsetMinutes) &&
    offsetMinutes >= MIN_UTC_OFFSET_MINUTES &&
    offsetMinutes <= MAX_UTC_OFFSET_MINUTES
  );
}

/**
 * A validated offset, or `undefined`.
 *
 * Offsets reach the app from a cookie and from legacy URLs, so every consumer
 * has to decide what to do with a bad one. Funnelling that through one function
 * keeps the decision identical everywhere instead of repeating the same
 * `typeof === "number" && isValid(...)` ternary at each call site.
 */
export function normalizeOffset(offsetMinutes: number | undefined): number | undefined {
  return typeof offsetMinutes === "number" && isValidUtcOffsetMinutes(offsetMinutes)
    ? offsetMinutes
    : undefined;
}

/** A validated offset with a stable fallback for arithmetic. */
export function offsetOrZero(offsetMinutes: number | undefined): number {
  return normalizeOffset(offsetMinutes) ?? 0;
}

/** `YYYY-MM-DD` from a Date's UTC fields. The only day-string builder. */
export function formatUtcDay(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

/**
 * `YYYY-MM-DD` from a Date's own fields (the runtime's zone).
 *
 * Only correct where the runtime's zone *is* the zone that matters — i.e. the
 * server's fallback when no visitor offset is known.
 */
export function formatLocalDay(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Shift an instant so its UTC fields read as the visitor's wall clock.
 *
 * This is deliberately not `toLocaleDateString`: the server has no tz database
 * guarantee and no visitor zone, and the offset is already known exactly.
 */
export function shiftToOffset(instant: Date, offsetMinutes: number): Date {
  return new Date(instant.getTime() + offsetMinutes * 60_000);
}

/** `shiftToOffset` for an AniList epoch-second timestamp. */
export function shiftEpochSecondsToOffset(epochSeconds: number, offsetMinutes: number): Date {
  return new Date((epochSeconds + offsetMinutes * 60) * 1000);
}

/** Calendar day (YYYY-MM-DD) of an epoch second in the offset's zone. */
export function calendarDayFromEpoch(epochSeconds: number, offsetMinutes: number): string {
  return formatUtcDay(shiftEpochSecondsToOffset(epochSeconds, offsetMinutes));
}

/**
 * Calendar day of an epoch second in the runtime's own zone.
 *
 * Only for the fallback where no visitor offset is known: `getAiringDayBounds`
 * anchors that window to server-local midnight, so bucketing must use the same
 * zone. Production runs UTC (where this equals the zero-offset path); local dev
 * on a non-UTC machine would otherwise fetch one day and bucket another.
 */
export function calendarDayFromEpochLocal(epochSeconds: number): string {
  return formatLocalDay(new Date(epochSeconds * 1000));
}

/** Current calendar day (YYYY-MM-DD) in the offset's zone. */
export function calendarDayNow(offsetMinutes: number, now: Date = new Date()): string {
  return formatUtcDay(shiftToOffset(now, offsetMinutes));
}

/**
 * The visitor's "today", falling back to the server's own day.
 *
 * Callers that hold a validated offset get their local day; everyone else gets
 * the runtime's day, which is the best available answer rather than a wrong one.
 */
export function todayInOffset(offsetMinutes?: number, now: Date = new Date()): string {
  const offset = normalizeOffset(offsetMinutes);
  return offset === undefined ? formatLocalDay(now) : calendarDayNow(offset, now);
}

/** Hour (0-23) of an epoch second within the offset's local day. */
export function hourInOffset(epochSeconds: number, offsetMinutes: number): number {
  return shiftEpochSecondsToOffset(epochSeconds, offsetMinutes).getUTCHours();
}

/** Minutes east of UTC for the given instant. Client-side only. */
export function getLocalOffsetMinutes(date: Date = new Date()): number {
  return -date.getTimezoneOffset();
}

/** Add days to a YYYY-MM-DD string (UTC-safe, zone-independent). */
export function addDays(day: string, days: number): string {
  const [year = 0, month = 0, dayOfMonth = 0] = day.split("-").map(Number);
  return formatUtcDay(new Date(Date.UTC(year, month - 1, dayOfMonth + days)));
}

/** Return whether a string is a real calendar date in YYYY-MM-DD form. */
export function isValidCalendarDay(day: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return false;

  const year = Number(match[1] ?? 0);
  const month = Number(match[2] ?? 0);
  const dayOfMonth = Number(match[3] ?? 0);
  const probe = new Date(Date.UTC(year, month - 1, dayOfMonth));

  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === dayOfMonth
  );
}

/**
 * A YYYY-MM-DD calendar day as a Date pinned to UTC midnight.
 *
 * `new Date(day + "T00:00:00")` parses in the *runtime's* zone (UTC on the
 * server, the visitor's in the browser), so a weekday label could land on a
 * different day than the one the URL names. Parse and format in UTC instead.
 */
export function calendarDayToUtc(day: string): Date | null {
  // `new Date("2026-02-30T00:00:00Z")` rolls over to March 2 instead of
  // returning an invalid date, so validate the calendar day first.
  if (!isValidCalendarDay(day)) return null;
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isFinite(date.getTime()) ? date : null;
}

/** Epoch seconds of a day's midnight in the offset's zone. */
export function epochSecondsForDayStart(day: string, offsetMinutes = 0): number | null {
  if (!isValidCalendarDay(day)) return null;

  const [year = 0, month = 0, dayOfMonth = 0] = day.split("-").map(Number);
  const utcMidnight = Date.UTC(year, month - 1, dayOfMonth);
  const start = Math.floor(utcMidnight / 1000) - offsetMinutes * 60;

  return Number.isSafeInteger(start) ? start : null;
}

/** Seconds in one calendar day — the width of every airing window. */
export const SECONDS_PER_DAY = MINUTES_PER_DAY * 60;
