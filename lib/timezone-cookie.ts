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

function seasonKey(date: Date): string {
  return `${date.getUTCFullYear()}-${Math.floor(date.getUTCMonth() / 3)}`;
}

/**
 * Whether the route needs a server refresh after the timezone cookie syncs.
 *
 * Most paths read the offset directly at request time, so a changed cookie
 * must refresh them. The homepage only uses the server offset for "This
 * season": Tonight formats wall-clock times in the browser when the cookie was
 * missing, so a first visit only needs a refresh when the visitor's local
 * season differs from the server's UTC season (a few hours around a quarter
 * boundary instead of every new visitor's whole page tree).
 */
export function shouldRefreshForTimezone(
  pathname: string,
  options: {
    offsetMinutes?: number | undefined;
    previousCookie?: string | undefined;
    now?: Date | undefined;
  } = {},
): boolean {
  const sensitive = TIMEZONE_SENSITIVE_PATHS.has(pathname) || pathname.startsWith("/airing/");
  if (!sensitive) return false;
  if (pathname !== "/") return true;
  if (options.previousCookie !== undefined) return true;
  if (options.offsetMinutes === undefined) return true;
  const now = options.now ?? new Date();
  const offsetMinutes = Number.isFinite(options.offsetMinutes) ? options.offsetMinutes : 0;
  const local = new Date(now.getTime() + offsetMinutes * 60_000);
  return seasonKey(local) !== seasonKey(now);
}
