import { describe, expect, test } from "bun:test";

import { getDateTimeFormat } from "@/lib/intl-formatters";

describe("getDateTimeFormat", () => {
  test("reuses a formatter instance for the same cache key", () => {
    const options: Intl.DateTimeFormatOptions = { weekday: "short" };
    const first = getDateTimeFormat("test-weekday", "en-US", options, "UTC");
    const second = getDateTimeFormat("test-weekday", "en-US", options, "UTC");
    expect(first).toBe(second);
  });

  test("formats a date in UTC regardless of runtime timezone", () => {
    const formatter = getDateTimeFormat(
      "test-day-label",
      "en-US",
      { weekday: "long", month: "long", day: "numeric" },
      "UTC",
    );
    expect(formatter.format(new Date("2026-12-17T23:30:00Z"))).toBe("Thursday, December 17");
  });
});
