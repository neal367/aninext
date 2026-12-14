import { describe, expect, test } from "bun:test";

import {
  formatCount,
  formatFuzzyDate,
  formatHeight,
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

describe("formatHeight", () => {
  test("prefers metric, falls back to imperial, collapses equal ranges", () => {
    expect(formatHeight({ initial: { metric: 172.4, imperial: "5'8\"" } })).toBe("172 cm");
    expect(formatHeight({ initial: { imperial: "5'8\"" } })).toBe("5'8\"");
    expect(formatHeight({ min: { metric: 170 }, max: { metric: 175 } })).toBe("170 cm–175 cm");
    expect(formatHeight({ min: { metric: 172 }, max: { metric: 172 } })).toBe("172 cm");
    expect(formatHeight(undefined)).toBeUndefined();
  });
});
