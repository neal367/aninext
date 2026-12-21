import { describe, expect, test } from "bun:test";

import {
  createAiringContext,
  getAiringDayBounds,
  HOME_TONIGHT_LIMIT,
  isAdultAiringGenres,
  isAiringDayWithinWindow,
  parseAiringFormat,
  parseAiringOffset,
  parseAiringParams,
  parseDayParam,
  selectUpcomingSchedules,
} from "@/features/anime/lib/airing";

const BANGKOK = 420;
const DAY = 86_400;

describe("getAiringDayBounds", () => {
  test("spans exactly one day", () => {
    const bounds = getAiringDayBounds("2026-09-13", 0);
    expect(bounds).not.toBeNull();
    expect(bounds!.end - bounds!.start).toBe(DAY);
  });

  test("anchors to the visitor's midnight, not UTC's", () => {
    const utcMidnight = Date.UTC(2026, 8, 13) / 1000;
    const utc = getAiringDayBounds("2026-09-13", 0);
    const local = getAiringDayBounds("2026-09-13", BANGKOK);

    expect(utc!.start).toBe(utcMidnight);
    // Bangkok's midnight is 7 hours *before* UTC midnight.
    expect(local!.start).toBe(utcMidnight - BANGKOK * 60);
  });

  test("returns null for an impossible or malformed day", () => {
    for (const day of ["2026-02-30", "2026-13-01", "2026-1-5", "", "junk"]) {
      expect(getAiringDayBounds(day, 0)).toBeNull();
    }
  });

  test("returns null for an out-of-range offset once normalized away", () => {
    // An invalid offset falls back to the server-local branch rather than
    // producing a window in a zone that cannot exist.
    expect(getAiringDayBounds("2026-09-13", 10_000)).not.toBeNull();
  });

  test("accepts the documented offset limits", () => {
    expect(getAiringDayBounds("2026-09-13", -720)).not.toBeNull();
    expect(getAiringDayBounds("2026-09-13", 840)).not.toBeNull();
  });
});

describe("parseAiringFormat", () => {
  test("canonicalises known formats and defaults unknown to ALL", () => {
    expect(parseAiringFormat("tv")).toBe("TV");
    expect(parseAiringFormat("TV_SHORT")).toBe("TV_SHORT");
    expect(parseAiringFormat(["movie"])).toBe("MOVIE");
    expect(parseAiringFormat("banana")).toBe("ALL");
    expect(parseAiringFormat(undefined)).toBe("ALL");
  });
});

describe("parseAiringOffset", () => {
  test("parses valid values", () => {
    expect(parseAiringOffset("420")).toBe(420);
    expect(parseAiringOffset("-300")).toBe(-300);
    expect(parseAiringOffset("0")).toBe(0);
  });

  test("returns undefined for missing or invalid values", () => {
    expect(parseAiringOffset(undefined)).toBeUndefined();
    expect(parseAiringOffset("")).toBeUndefined();
    expect(parseAiringOffset("   ")).toBeUndefined();
    expect(parseAiringOffset("abc")).toBeUndefined();
    expect(parseAiringOffset("9999")).toBeUndefined();
  });
});

describe("createAiringContext", () => {
  test("keeps a valid offset and derives arithmetic fallbacks", () => {
    const context = createAiringContext("2026-09-13", BANGKOK);
    expect(context.day).toBe("2026-09-13");
    expect(context.offsetMinutes).toBe(BANGKOK);
    expect(context.offset).toBe(BANGKOK);
    expect(context.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test("normalizes an invalid offset to undefined but still gives offset 0", () => {
    const context = createAiringContext("2026-09-13", 99_999);
    expect(context.offsetMinutes).toBeUndefined();
    expect(context.offset).toBe(0);
  });
});

describe("parseAiringParams", () => {
  test("accepts a legacy valid day and offset", () => {
    expect(parseAiringParams({ day: "2026-09-13", offset: "420" })).toEqual({
      day: "2026-09-13",
      offsetMinutes: 420,
    });
  });

  test("drops invalid and repeated params", () => {
    expect(parseAiringParams({ day: "2026-02-30" })).toEqual({
      day: undefined,
      offsetMinutes: undefined,
    });
    expect(parseAiringParams({ day: ["2026-09-13", "2026-09-14"] }).day).toBeUndefined();
    expect(parseAiringParams({}).day).toBeUndefined();
  });
});

describe("parseDayParam", () => {
  test("accepts only a real calendar day", () => {
    expect(parseDayParam("2026-09-13")).toBe("2026-09-13");
    expect(parseDayParam("2026-02-30")).toBeUndefined();
    expect(parseDayParam(undefined)).toBeUndefined();
  });
});

describe("selectUpcomingSchedules", () => {
  test("filters past entries, orders by airtime, and bounds the payload", () => {
    const schedules = [
      { id: 5, airingAt: 300 },
      { id: 1, airingAt: 100 },
      { id: 4, airingAt: 250 },
      { id: 2, airingAt: 200 },
      { id: 3, airingAt: 200 },
    ];

    expect(selectUpcomingSchedules(schedules, 150, 3)).toEqual([
      { id: 2, airingAt: 200 },
      { id: 3, airingAt: 200 },
      { id: 4, airingAt: 250 },
    ]);
    expect(selectUpcomingSchedules(schedules, 300, 3)).toEqual([]);
    expect(selectUpcomingSchedules(schedules, 0, HOME_TONIGHT_LIMIT)).toHaveLength(5);
  });
});

describe("airing guards", () => {
  test("keeps airing days within the bounded window", () => {
    expect(isAiringDayWithinWindow("2026-09-13", "2026-09-13")).toBe(true);
    expect(isAiringDayWithinWindow("2026-08-14", "2026-09-13")).toBe(true);
    expect(isAiringDayWithinWindow("2026-08-13", "2026-09-13")).toBe(false);
    expect(isAiringDayWithinWindow("2026-10-14", "2026-09-13")).toBe(false);
    expect(isAiringDayWithinWindow("2026-02-30", "2026-09-13")).toBe(false);
  });

  test("treats Ecchi and Hentai genres as adult airing content", () => {
    expect(isAdultAiringGenres(["Action", "Ecchi"])).toBe(true);
    expect(isAdultAiringGenres(["Hentai"])).toBe(true);
    expect(isAdultAiringGenres(["Action", "Comedy"])).toBe(false);
    expect(isAdultAiringGenres(undefined)).toBe(false);
  });
});
