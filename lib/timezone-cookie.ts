/**
 * Visitor UTC-offset cookie helpers shared by the root client bootstrap and
 * its tests.
 *
 * The cookie stores whole minutes east of UTC (Bangkok = 420), matching
 * `lib/date`'s convention. The server cannot infer a visitor's timezone from
 * the request alone, so the first browser visit records it here; routes whose
 * content depends on the offset refresh once when the value is missing or
 * changed instead of showing server-zone labels until the next navigation.
 */

export const TZ_COOKIE = "tz_offset";
export const TZ_COOKIE_MAX_AGE_SECONDS = 31_536_000; // one year

/** Read one cookie value from a `document.cookie` / `Cookie` header string. */
export function readCookieValue(cookieHeader: string, name: string): string | undefined {
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    if (part.slice(0, separator).trim() !== name) continue;
    const raw = part.slice(separator + 1).trim();
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  return undefined;
}

/** Minutes east of UTC for the browser's current local time. */
export function resolveClientOffsetMinutes(now: Date = new Date()): number {
  return -now.getTimezoneOffset();
}

/** Whether a stored cookie must be rewritten to carry the current offset. */
export function timezoneCookieNeedsSync(
  currentValue: string | undefined,
  offsetMinutes: number,
): boolean {
  return currentValue !== String(offsetMinutes);
}

const TIMEZONE_SENSITIVE_PATHS = new Set([
  "/",
  "/airing",
  "/anime/popular",
  "/anime/seasonal",
  "/anime/collections/popular",
  "/anime/collections/seasonal",
]);

/**
 * Routes whose rendered data changes with the visitor's offset: airing day
 * windows/band hours, the current-season collection, and the homepage's
 * "This season" rail. Other routes only need the cookie stored for later.
 */
export function shouldRefreshForTimezone(pathname: string): boolean {
  return TIMEZONE_SENSITIVE_PATHS.has(pathname) || pathname.startsWith("/airing/");
}
