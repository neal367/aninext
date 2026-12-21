import { describe, expect, test } from "bun:test";

import {
  readCookieValue,
  resolveClientOffsetMinutes,
  shouldRefreshForTimezone,
  timezoneCookieNeedsSync,
  TZ_COOKIE,
} from "@/lib/timezone-cookie";

describe("timezone cookie helpers", () => {
  test("reads one named cookie from a cookie string", () => {
    expect(readCookieValue("foo=1; tz_offset=420; bar=2", TZ_COOKIE)).toBe("420");
    expect(readCookieValue("tz_offset=-300", TZ_COOKIE)).toBe("-300");
    expect(readCookieValue("foo=1; tz_offset=0", TZ_COOKIE)).toBe("0");
    expect(readCookieValue("foo=1; other=2", TZ_COOKIE)).toBeUndefined();
    expect(readCookieValue("", TZ_COOKIE)).toBeUndefined();
  });

  test("decodes escaped cookie values without throwing on malformed ones", () => {
    expect(readCookieValue("tz_offset=%2B420", TZ_COOKIE)).toBe("+420");
    expect(readCookieValue("tz_offset=%E0%A4%A", TZ_COOKIE)).toBe("%E0%A4%A");
  });

  test("converts getTimezoneOffset's west-positive minutes into east-positive minutes", () => {
    const bangkok = { getTimezoneOffset: () => -420 } as unknown as Date;
    const newYork = { getTimezoneOffset: () => 300 } as unknown as Date;
    expect(resolveClientOffsetMinutes(bangkok)).toBe(420);
    expect(resolveClientOffsetMinutes(newYork)).toBe(-300);
  });

  test("sync is needed when the cookie is missing or stale", () => {
    expect(timezoneCookieNeedsSync(undefined, 420)).toBe(true);
    expect(timezoneCookieNeedsSync("0", 420)).toBe(true);
    expect(timezoneCookieNeedsSync("420", 420)).toBe(false);
    expect(timezoneCookieNeedsSync("-300", -300)).toBe(false);
  });

  test("only offset-sensitive routes refresh after syncing the cookie", () => {
    for (const path of [
      "/",
      "/airing",
      "/airing/2026-12-17",
      "/anime/seasonal",
      "/anime/popular",
      "/anime/collections/seasonal",
    ]) {
      expect(shouldRefreshForTimezone(path)).toBe(true);
    }
    for (const path of ["/anime/trending", "/manga/popular", "/search", "/character/40"]) {
      expect(shouldRefreshForTimezone(path)).toBe(false);
    }
  });

  test("homepage first visits skip refresh unless the local season differs", () => {
    const midSeason = new Date("2026-12-21T00:00:00Z");
    expect(shouldRefreshForTimezone("/", { offsetMinutes: 420, now: midSeason })).toBe(false);
    expect(shouldRefreshForTimezone("/", { offsetMinutes: -300, now: midSeason })).toBe(false);

    const boundary = new Date("2026-12-31T20:00:00Z");
    expect(shouldRefreshForTimezone("/", { offsetMinutes: 420, now: boundary })).toBe(true);
    expect(shouldRefreshForTimezone("/", { offsetMinutes: 0, now: boundary })).toBe(false);

    // A stale cookie means the server rendered the wall-clock in the old zone,
    // so the homepage still needs a refresh even within one season.
    expect(
      shouldRefreshForTimezone("/", {
        offsetMinutes: 420,
        previousCookie: "0",
        now: midSeason,
      }),
    ).toBe(true);
    expect(shouldRefreshForTimezone("/airing", { offsetMinutes: 420, now: midSeason })).toBe(true);
  });
});
