import { describe, expect, test } from "bun:test";

import {
  formatChapterCount,
  formatCount,
  formatEpisodeCount,
  formatFuzzyDate,
  formatHeight,
  formatMediaRelease,
  formatRuntime,
  formatVolumeCount,
  formatYearsActive,
} from "@/features/anime/lib/entity-format";

describe("formatFuzzyDate", () => {
  test("renders the most specific parts present", () => {
    expect(formatFuzzyDate({ year: 2026, month: 10, day: 4 })).toBe("Oct 4, 2026");
    expect(formatFuzzyDate({ year: 2026, month: 10 })).toBe("Oct 2026");
    expect(formatFuzzyDate({ year: 2026 })).toBe("2026");
    expect(formatFuzzyDate({ month: 10, day: 4 })).toBe("Oct 4");
  });

  test("ignores out-of-range months and empty dates", () => {
    expect(formatFuzzyDate({ year: 2026, month: 13, day: 4 })).toBe("2026");
    expect(formatFuzzyDate({})).toBeUndefined();
    expect(formatFuzzyDate(undefined)).toBeUndefined();
  });
});

describe("formatYearsActive and formatCount", () => {
  test("open-ended and closed ranges", () => {
    expect(formatYearsActive([2020])).toBe("2020–present");
    expect(formatYearsActive([2020, 2024])).toBe("2020–2024");
    expect(formatYearsActive([])).toBeUndefined();
    expect(formatYearsActive(undefined)).toBeUndefined();
  });

  test("compact counts", () => {
    expect(formatCount(999)).toBe("999");
    expect(formatCount(1500)).toBe("1.5K");
    expect(formatCount(undefined)).toBeUndefined();
  });
});

describe("detail media facts", () => {
  test("formats counts and runtimes for people, not machines", () => {
    expect(formatEpisodeCount(1)).toBe("1 episode");
    expect(formatEpisodeCount(12)).toBe("12 episodes");
    expect(formatEpisodeCount(0)).toBeUndefined();
    expect(formatChapterCount(1)).toBe("1 chapter");
    expect(formatChapterCount(120)).toBe("120 chapters");
    expect(formatVolumeCount(1)).toBe("1 volume");
    expect(formatVolumeCount(12)).toBe("12 volumes");
    expect(formatRuntime(45)).toBe("45 min");
    expect(formatRuntime(60)).toBe("1h");
    expect(formatRuntime(107)).toBe("1h 47m");
    expect(formatRuntime(undefined)).toBeUndefined();
  });

  test("describes upcoming, running, and finished release windows", () => {
    expect(formatMediaRelease({ status: "NOT_YET_RELEASED", endDate: { year: 2027 } })).toBe(
      "Expected 2027",
    );
    expect(
      formatMediaRelease({
        status: "NOT_YET_RELEASED",
        startDate: { year: 2027 },
        season: "SPRING",
        seasonYear: 2027,
      }),
    ).toBe("Expected Spring 2027");
    expect(
      formatMediaRelease({
        status: "NOT_YET_RELEASED",
        startDate: { year: 2027, month: 4 },
        season: "SPRING",
        seasonYear: 2027,
      }),
    ).toBe("Expected Apr 2027");
    expect(formatMediaRelease({ status: "NOT_YET_RELEASED" })).toBe("TBA");
    expect(formatMediaRelease({ status: "RELEASING", startDate: { year: 2026, month: 10 } })).toBe(
      "Oct 2026 – present",
    );
    expect(
      formatMediaRelease({
        status: "FINISHED",
        startDate: { year: 2024, month: 4 },
        endDate: { year: 2024, month: 6 },
      }),
    ).toBe("Apr 2024 – Jun 2024");
    expect(
      formatMediaRelease({
        status: "FINISHED",
        startDate: { year: 2024 },
        endDate: { year: 2024 },
      }),
    ).toBe("2024");
    expect(formatMediaRelease({ status: "FINISHED", endDate: { year: 2027 } })).toBe("2027");
    expect(formatMediaRelease({})).toBeUndefined();
  });
});

describe("formatHeight", () => {
  test("prefers metric, falls back to imperial, collapses equal ranges", () => {
    expect(formatHeight({ initial: { metric: 172.4, imperial: "5'8\"" } })).toBe("172 cm");
    expect(formatHeight({ initial: { imperial: "5'8\"" } })).toBe("5'8\"");
    expect(formatHeight({ min: { metric: 170 }, max: { metric: 175 } })).toBe("170 cm–175 cm");
    expect(formatHeight({ min: { metric: 172 }, max: { metric: 172 } })).toBe("172 cm");
    expect(formatHeight(undefined)).toBeUndefined();
  });
});
