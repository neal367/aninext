import { describe, expect, test } from "bun:test";

import { parseEntityId } from "@/features/anime/lib/entity";
import {
  formatCount,
  formatFuzzyDate,
  formatYearsActive,
} from "@/features/anime/lib/entity-format";

describe("parseEntityId", () => {
  test("accepts positive 32-bit ids", () => {
    expect(parseEntityId("1")).toBe(1);
    expect(parseEntityId("2147483647")).toBe(2147483647);
  });

  test("rejects malformed or out-of-range ids", () => {
    expect(parseEntityId("")).toBeNull();
    expect(parseEntityId("0")).toBeNull();
    expect(parseEntityId("-1")).toBeNull();
    expect(parseEntityId("abc")).toBeNull();
    expect(parseEntityId("1.5")).toBeNull();
    expect(parseEntityId("2147483648")).toBeNull();
  });
});

describe("formatFuzzyDate", () => {
  test("renders partial dates without inventing missing parts", () => {
    expect(formatFuzzyDate({ year: 1985, month: 9, day: 3 })).toBe("Sep 3, 1985");
    expect(formatFuzzyDate({ month: 9, day: 3 })).toBe("Sep 3");
    expect(formatFuzzyDate({ year: 1985, month: 9 })).toBe("Sep 1985");
    expect(formatFuzzyDate({ year: 1985 })).toBe("1985");
    expect(formatFuzzyDate(undefined)).toBeUndefined();
  });

  test("ignores an out-of-range month", () => {
    expect(formatFuzzyDate({ year: 1985, month: 13, day: 3 })).toBe("1985");
  });
});

describe("formatYearsActive", () => {
  test("formats an open-ended or closed span", () => {
    expect(formatYearsActive([2004])).toBe("2004–present");
    expect(formatYearsActive([2004, 2020])).toBe("2004–2020");
    expect(formatYearsActive(undefined)).toBeUndefined();
    expect(formatYearsActive([])).toBeUndefined();
  });
});

describe("formatCount", () => {
  test("compacts large counts and preserves undefined", () => {
    expect(formatCount(1200)).toBe("1.2K");
    expect(formatCount(1_200_000)).toBe("1.2M");
    expect(formatCount(undefined)).toBeUndefined();
  });
});
