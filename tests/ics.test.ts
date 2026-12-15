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
});
