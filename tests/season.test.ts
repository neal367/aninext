import { describe, expect, test } from "bun:test";

import {
  formatSeasonLabel,
  getCurrentSeason,
  parseSeason,
  shiftSeason,
} from "@/features/anime/lib/season";

const BANGKOK = 420;

describe("getCurrentSeason", () => {
  test("uses the visitor offset at a quarter boundary", () => {
    // 2026-03-31T20:00Z is still Q1 in UTC but already April in Bangkok.
    const instant = new Date(Date.UTC(2026, 2, 31, 20, 0, 0));

    expect(getCurrentSeason(0, instant)).toEqual({ season: "WINTER", seasonYear: 2026 });
    expect(getCurrentSeason(BANGKOK, instant)).toEqual({ season: "SPRING", seasonYear: 2026 });
  });

  test("crosses the year boundary in the visitor's zone", () => {
    // 2026-12-31T20:00Z is 2027-01-01 in Bangkok.
    const instant = new Date(Date.UTC(2026, 11, 31, 20, 0, 0));

    expect(getCurrentSeason(0, instant)).toEqual({ season: "FALL", seasonYear: 2026 });
    expect(getCurrentSeason(BANGKOK, instant)).toEqual({ season: "WINTER", seasonYear: 2027 });
  });
});

describe("parseSeason", () => {
  test("accepts either URL spelling and returns the canonical enum", () => {
    expect(parseSeason("summer")).toBe("SUMMER");
    expect(parseSeason("SUMMER")).toBe("SUMMER");
    expect(parseSeason("Fall")).toBe("FALL");
    expect(parseSeason("  winter  ")).toBe("WINTER");
  });

  test("rejects unknown seasons so the page falls back to the current one", () => {
    expect(parseSeason("monsoon")).toBeUndefined();
    expect(parseSeason("")).toBeUndefined();
    expect(parseSeason(undefined)).toBeUndefined();
  });
});

describe("shiftSeason", () => {
  test("crosses year boundaries in both directions", () => {
    expect(shiftSeason("FALL", 2026, 1)).toEqual({ season: "WINTER", seasonYear: 2027 });
    expect(shiftSeason("WINTER", 2026, -1)).toEqual({ season: "FALL", seasonYear: 2025 });
    expect(shiftSeason("SPRING", 2026, 4)).toEqual({ season: "SPRING", seasonYear: 2027 });
  });
});

describe("formatSeasonLabel", () => {
  test("renders the canonical season in title case", () => {
    expect(formatSeasonLabel("FALL")).toBe("Fall");
    expect(formatSeasonLabel("WINTER")).toBe("Winter");
  });
});
