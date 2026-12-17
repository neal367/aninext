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
});
