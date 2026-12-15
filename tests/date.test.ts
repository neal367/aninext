import { describe, expect, test } from "bun:test";

import {
  addDays,
  calendarDayFromEpoch,
  calendarDayFromEpochLocal,
  calendarDayNow,
  calendarDayToUtc,
  epochSecondsForDayStart,
  formatLocalDay,
  formatUtcDay,
  hourInOffset,
  isValidCalendarDay,
  isValidUtcOffsetMinutes,
  normalizeOffset,
  offsetOrZero,
  shiftEpochSecondsToOffset,
  shiftToOffset,
  todayInOffset,
} from "@/lib/date";

const BANGKOK = 420; // +07:00
const NEW_YORK = -300; // -05:00
const INDIA = 330; // +05:30
const NEPAL = 345; // +05:45
const CHATHAM = 765; // +12:45

describe("isValidUtcOffsetMinutes", () => {
  test("accepts real-world offsets including quarter-hour zones", () => {
    for (const offset of [NEW_YORK, 0, BANGKOK, INDIA, NEPAL, CHATHAM]) {
      expect(isValidUtcOffsetMinutes(offset)).toBe(true);
    }
  });

  test("rejects out-of-range, fractional and non-finite values", () => {
    expect(isValidUtcOffsetMinutes(-721)).toBe(false);
    expect(isValidUtcOffsetMinutes(841)).toBe(false);
    expect(isValidUtcOffsetMinutes(90.5)).toBe(false);
    expect(isValidUtcOffsetMinutes(Number.NaN)).toBe(false);
  });

  test("is inclusive at both documented limits", () => {
    expect(isValidUtcOffsetMinutes(-720)).toBe(true);
    expect(isValidUtcOffsetMinutes(840)).toBe(true);
  });
});

describe("normalizeOffset / offsetOrZero", () => {
  test("passes valid offsets through and drops everything else", () => {
    expect(normalizeOffset(BANGKOK)).toBe(BANGKOK);
    expect(normalizeOffset(undefined)).toBeUndefined();
    expect(normalizeOffset(9999)).toBeUndefined();
    expect(normalizeOffset(Number.NaN)).toBeUndefined();
  });

  test("falls back to zero only for arithmetic", () => {
    expect(offsetOrZero(undefined)).toBe(0);
    expect(offsetOrZero(NEW_YORK)).toBe(NEW_YORK);
  });
});

describe("formatUtcDay", () => {
  test("zero-pads month and day", () => {
    expect(formatUtcDay(new Date(Date.UTC(2026, 0, 5)))).toBe("2026-01-05");
    expect(formatUtcDay(new Date(Date.UTC(2026, 11, 31)))).toBe("2026-12-31");
  });

  test("reads UTC fields, not the runtime zone", () => {
    // 23:30 UTC is still the 14th even where local time has rolled to the 15th.
    expect(formatUtcDay(new Date(Date.UTC(2026, 5, 14, 23, 30)))).toBe("2026-06-14");
  });
});

describe("addDays", () => {
  test("crosses month and year boundaries", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
  });

  test("handles leap days", () => {
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2024-02-29", 1)).toBe("2024-03-01");
    expect(addDays("2025-02-28", 1)).toBe("2025-03-01");
  });

  test("is reversible over a long span", () => {
    let day = "2026-03-01";
    for (let i = 0; i < 400; i += 1) day = addDays(day, 1);
    for (let i = 0; i < 400; i += 1) day = addDays(day, -1);
    expect(day).toBe("2026-03-01");
  });

  test("adding zero is a no-op", () => {
    expect(addDays("2026-07-04", 0)).toBe("2026-07-04");
  });
});

describe("isValidCalendarDay", () => {
  test("accepts well-formed real dates", () => {
    expect(isValidCalendarDay("2026-09-13")).toBe(true);
    expect(isValidCalendarDay("2024-02-29")).toBe(true);
  });

  test("rejects impossible dates and malformed input", () => {
    expect(isValidCalendarDay("2026-02-30")).toBe(false);
    expect(isValidCalendarDay("2025-02-29")).toBe(false);
    expect(isValidCalendarDay("2026-13-01")).toBe(false);
    expect(isValidCalendarDay("2026-00-10")).toBe(false);
    expect(isValidCalendarDay("2026-1-5")).toBe(false);
    expect(isValidCalendarDay("")).toBe(false);
    expect(isValidCalendarDay("not-a-day")).toBe(false);
  });
});

describe("calendarDayToUtc", () => {
  test("pins to UTC midnight regardless of runtime zone", () => {
    const date = calendarDayToUtc("2026-09-13");
    expect(date?.toISOString()).toBe("2026-09-13T00:00:00.000Z");
  });

  test("returns null for junk and impossible calendar dates", () => {
    expect(calendarDayToUtc("junk")).toBeNull();
    expect(calendarDayToUtc("2026-02-30")).toBeNull();
  });
});

describe("shiftEpochSecondsToOffset", () => {
  test("moves the instant by the offset so UTC fields read as wall clock", () => {
    // 2026-09-13T00:00:00Z is 07:00 in Bangkok.
    const epoch = Date.UTC(2026, 8, 13, 0, 0, 0) / 1000;
    expect(shiftEpochSecondsToOffset(epoch, BANGKOK).getUTCHours()).toBe(7);
    expect(shiftEpochSecondsToOffset(epoch, NEW_YORK).getUTCHours()).toBe(19);
    // Half-hour and quarter-hour zones must not truncate to whole hours.
    const india = shiftEpochSecondsToOffset(epoch, INDIA);
    expect(india.getUTCHours()).toBe(5);
    expect(india.getUTCMinutes()).toBe(30);

    const nepal = shiftEpochSecondsToOffset(epoch, NEPAL);
    expect(nepal.getUTCHours()).toBe(5);
    expect(nepal.getUTCMinutes()).toBe(45);
  });
});

describe("calendarDayFromEpoch", () => {
  test("buckets an instant into the visitor's day, not UTC's", () => {
    // 2026-09-13T20:00Z is already the 14th in Bangkok (+7).
    const epoch = Date.UTC(2026, 7, 13, 20, 0, 0) / 1000;
    expect(calendarDayFromEpoch(epoch, 0)).toBe("2026-08-13");
    expect(calendarDayFromEpoch(epoch, BANGKOK)).toBe("2026-08-14");
  });

  test("handles a negative offset crossing back a day", () => {
    // 2026-09-13T03:00Z is still the 12th in New York (-5).
    const epoch = Date.UTC(2026, 8, 13, 3, 0, 0) / 1000;
    expect(calendarDayFromEpoch(epoch, 0)).toBe("2026-09-13");
    expect(calendarDayFromEpoch(epoch, NEW_YORK)).toBe("2026-09-12");
  });

  test("reads the runtime's zone for the no-offset fallback", () => {
    // Build the instant from local fields, then read it back the same way; the
    // assertion is timezone-independent and proves the two paths agree.
    const localMidnight = new Date(2026, 8, 13, 0, 0, 0);
    expect(calendarDayFromEpochLocal(localMidnight.getTime() / 1000)).toBe("2026-09-13");
  });
});

describe("hourInOffset", () => {
  test("returns the wall-clock hour, wrapping correctly", () => {
    const epoch = Date.UTC(2026, 8, 13, 22, 0, 0) / 1000;
    expect(hourInOffset(epoch, BANGKOK)).toBe(5);
    expect(hourInOffset(epoch, 0)).toBe(22);
  });
});

describe("calendarDayNow / todayInOffset", () => {
  const instant = new Date(Date.UTC(2026, 8, 13, 18, 30));

  test("resolves the day in the offset's zone", () => {
    expect(calendarDayNow(BANGKOK, instant)).toBe("2026-09-14");
    expect(calendarDayNow(0, instant)).toBe("2026-09-13");
  });

  test("falls back to the runtime day when the offset is unknown", () => {
    expect(todayInOffset(undefined, instant)).toBe(formatLocalDay(instant));
    expect(todayInOffset(9999, instant)).toBe(formatLocalDay(instant));
    expect(todayInOffset(BANGKOK, instant)).toBe("2026-09-14");
  });
});

describe("epochSecondsForDayStart", () => {
  test("returns the day's midnight in the offset's zone", () => {
    const utcMidnight = Date.UTC(2026, 8, 13) / 1000;
    expect(epochSecondsForDayStart("2026-09-13", 0)).toBe(utcMidnight);
    expect(epochSecondsForDayStart("2026-09-13", BANGKOK)).toBe(utcMidnight - BANGKOK * 60);
  });

  test("rejects invalid days", () => {
    expect(epochSecondsForDayStart("2026-02-30", 0)).toBeNull();
  });
});

describe("shiftToOffset", () => {
  test("does not mutate the input", () => {
    const original = new Date(Date.UTC(2026, 8, 13, 12, 0));
    shiftToOffset(original, BANGKOK);
    expect(original.toISOString()).toBe("2026-09-13T12:00:00.000Z");
  });
});
