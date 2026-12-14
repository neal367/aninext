import { describe, expect, test } from "bun:test";

import {
  formatSeasonLabel,
  getCurrentSeason,
  parseSeason,
  seasonDateBounds,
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

describe("seasonDateBounds", () => {
  test("covers each calendar quarter with exclusive FuzzyDateInt bounds", () => {
    expect(seasonDateBounds("WINTER", 2026)).toEqual({ greater: 20251231, lesser: 20260401 });
    expect(seasonDateBounds("SPRING", 2026)).toEqual({ greater: 20260331, lesser: 20260701 });
    expect(seasonDateBounds("SUMMER", 2026)).toEqual({ greater: 20260630, lesser: 20261001 });
    expect(seasonDateBounds("FALL", 2026)).toEqual({ greater: 20260930, lesser: 20270101 });
  });

  test("quarters tile without gaps", () => {
    // Apr 1 (winter's exclusive lesser) is the day after Mar 31 (spring's
    // exclusive greater) — numeric FuzzyDateInt subtraction does not cross
    // month boundaries, so compare ordinally instead.
    const winter = seasonDateBounds("WINTER", 2026);
    const spring = seasonDateBounds("SPRING", 2026);
    expect(spring.greater).toBeLessThan(winter.lesser);
    expect(winter.lesser - spring.greater).toBe(70);
  });
});

describe("formatSeasonLabel", () => {
  test("renders the canonical season in title case", () => {
    expect(formatSeasonLabel("FALL")).toBe("Fall");
    expect(formatSeasonLabel("WINTER")).toBe("Winter");
  });
});
