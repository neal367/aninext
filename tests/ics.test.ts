import { describe, expect, test } from "bun:test";

import { airingCalendar } from "@/features/anime/lib/ics";

import type { AiringScheduleNode, Media } from "@/features/anime/types/anime";

const media: Media = {
  id: 16498,
  title: { english: "Attack on Titan" },
  coverImage: {},
  genres: [],
};

const item: AiringScheduleNode = {
  episode: 1,
  airingAt: 1_700_000_000,
  media,
};

const byteLength = (value: string): number => new TextEncoder().encode(value).length;

function expectValidFoldLines(ics: string): void {
  for (const line of ics.split("\r\n")) {
    expect(byteLength(line)).toBeLessThanOrEqual(75);
  }
}

describe("airingCalendar", () => {
  test("emits a UTC VEVENT with the media title and episode", () => {
    const ics = airingCalendar([item], 1_700_000_000);

    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("SUMMARY:Attack on Titan — Episode 1");
    expect(ics).toContain("DTSTART:20231114T221320Z");
    expect(ics).toContain("DTEND:20231114T224320Z");
    expect(ics).toContain("URL:https://ani-next.vercel.app/anime/16498/attack-on-titan");
    expect(ics).toContain("END:VCALENDAR");
  });

  test("skips schedules without media and duplicates", () => {
    const ics = airingCalendar(
      [item, item, { episode: 2, airingAt: 1_700_000_000, media: undefined }],
      1_700_000_000,
    );

    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  });

  test("folds long ASCII lines by octets, including continuation spaces", () => {
    const longTitle = "A Very Long Anime Title That Goes On And On With More Words Until It Folds";
    const ics = airingCalendar(
      [{ ...item, media: { ...media, title: { english: longTitle } } }],
      1_700_000_000,
    );

    expectValidFoldLines(ics);
    expect(ics).toContain("\r\n ");
    expect(ics.replace(/\r\n /g, "").replace(/\r\n/g, "\n")).toContain(
      `SUMMARY:${longTitle} — Episode 1`,
    );
  });

  test("folds non-ASCII titles without exceeding octets or splitting characters", () => {
    const japaneseTitle = "進撃の巨人 最終章 完結編 前編 特別編 👊".repeat(2);
    const ics = airingCalendar(
      [{ ...item, media: { ...media, title: { english: japaneseTitle } } }],
      1_700_000_000,
    );

    expectValidFoldLines(ics);
    const unfolded = ics.replace(/\r\n /g, "").replace(/\r\n/g, "\n");
    expect(unfolded).toContain(`SUMMARY:${japaneseTitle} — Episode 1`);
    expect(ics).not.toContain("\uFFFD");
  });
});
