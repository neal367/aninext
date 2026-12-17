import { describe, expect, test } from "bun:test";

import {
  collectVoiceActorIds,
  formatCountdown,
  getAiringPhase,
  getCover,
  getFaviconUrl,
  getMediaMetaLine,
  getStreamingLinks,
  getTimezoneLabel,
  getTitle,
  isSafeExternalUrl,
  stripHtml,
} from "@/features/anime/lib/media-helpers";

import type { CharacterEdge, Media } from "@/features/anime/types/anime";

const media = (patch: Partial<Media>): Media => ({
  id: 1,
  title: { romaji: "Romaji Title" },
  coverImage: {},
  genres: [],
  ...patch,
});

describe("stripHtml", () => {
  test("strips tags, converts breaks/blocks to spaces, decodes entities", () => {
    expect(stripHtml("<p>Hello<br>World</p>")).toBe("Hello World");
    expect(stripHtml("<div>A</div><p>B</p>")).toBe("A B");
    expect(stripHtml("Tom &amp; Jerry &quot;cartoon&quot; it&#39;s&nbsp;fine")).toBe(
      `Tom & Jerry "cartoon" it's fine`,
    );
    expect(stripHtml("a &hellip; b &mdash; c &ndash; d")).toBe("a … b — c – d");
    expect(stripHtml("&amp;lt;b&amp;gt;")).toBe("&lt;b&gt;");
    expect(stripHtml("<script>alert(1)</script>safe")).toBe("alert(1)safe");
  });

  test("collapses whitespace and maps empty results to undefined", () => {
    expect(stripHtml("  a \n\t b  ")).toBe("a b");
    expect(stripHtml(undefined)).toBeUndefined();
    expect(stripHtml("")).toBeUndefined();
    expect(stripHtml("<p></p>")).toBeUndefined();
  });
});

describe("getTitle and getCover fallbacks", () => {
  test("title prefers english, then romaji, then userPreferred, then Unknown", () => {
    expect(getTitle({ english: "EN", romaji: "RO", userPreferred: "UP" })).toBe("EN");
    expect(getTitle({ romaji: "RO", userPreferred: "UP" })).toBe("RO");
    expect(getTitle({ userPreferred: "UP" })).toBe("UP");
    expect(getTitle({})).toBe("Unknown");
  });

  test("cover prefers the requested tier, then larger tiers in order", () => {
    const image = { large: "L", medium: "M" };
    expect(getCover(image, "extraLarge")).toBe("L");
    expect(getCover(image, "medium")).toBe("M");
    expect(getCover({}, "large")).toBeUndefined();
    expect(getCover({ extraLarge: "XL" })).toBe("XL");
  });
});

describe("collectVoiceActorIds", () => {
  test("deduplicates staff ids across characters and dub languages", () => {
    const actor = (id: number) => ({ id, name: { full: `Actor ${id}` }, image: { medium: "" } });
    const character = (id: number): CharacterEdge["node"] => ({
      id,
      name: { full: `Character ${id}` },
      image: { medium: "" },
    });
    const edges: CharacterEdge[] = [
      {
        role: "MAIN",
        node: character(1),
        voiceActorsByLanguage: {
          JAPANESE: [actor(10), actor(11)],
          ENGLISH: [actor(10)],
        },
      },
      {
        role: "SUPPORTING",
        node: character(2),
        voiceActorsByLanguage: {
          JAPANESE: [actor(11), actor(12)],
        },
      },
    ];
    expect(collectVoiceActorIds(edges)).toEqual([10, 11, 12]);
    expect(collectVoiceActorIds([])).toEqual([]);
  });
});

describe("getStreamingLinks", () => {
  test("keeps STREAMING type and known sites, drops unsafe URLs", () => {
    const links = [
      { url: "https://x.example/a", site: "Crunchyroll", type: "INFO" },
      { url: "https://x.example/b", site: "Somewhere", type: "STREAMING" },
      { url: "javascript:alert(1)", site: "Crunchyroll", type: "STREAMING" },
      { url: "https://x.example/d", site: "Official Site", type: "INFO" },
    ];
    expect(getStreamingLinks(links).map((l) => l.url)).toEqual([
      "https://x.example/a",
      "https://x.example/b",
    ]);
    expect(getStreamingLinks(undefined)).toEqual([]);
  });
});

describe("isSafeExternalUrl and getFaviconUrl", () => {
  test("only http(s) absolute URLs are safe", () => {
    expect(isSafeExternalUrl("https://example.com/x")).toBe(true);
    expect(isSafeExternalUrl("http://example.com")).toBe(true);
    expect(isSafeExternalUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeExternalUrl("data:text/html;base64,x")).toBe(false);
    expect(isSafeExternalUrl("/relative/path")).toBe(false);
    expect(isSafeExternalUrl(undefined)).toBe(false);
  });

  test("favicon URL targets the parsed hostname, empty on garbage", () => {
    expect(getFaviconUrl("https://www.crunchyroll.com/watch/1")).toBe(
      "https://www.google.com/s2/favicons?domain=www.crunchyroll.com&sz=32",
    );
    expect(getFaviconUrl("not a url")).toBe("");
  });
});

describe("airing phase and countdown", () => {
  const now = 1_700_000_000;

  test("phase boundaries: future upcoming, last 30min live, then aired", () => {
    expect(getAiringPhase(now + 60, now)).toBe("upcoming");
    expect(getAiringPhase(now, now)).toBe("live");
    expect(getAiringPhase(now - 1799, now)).toBe("live");
    expect(getAiringPhase(now - 1800, now)).toBe("aired");
  });

  test("countdown formats minutes, hours, and days", () => {
    expect(formatCountdown(now - 5, now)).toBe("");
    expect(formatCountdown(now + 45 * 60, now)).toBe("45m");
    expect(formatCountdown(now + (2 * 3600 + 5 * 60), now)).toBe("2h 5m");
    expect(formatCountdown(now + 24 * 3600, now)).toBe("1d 0h");
    expect(formatCountdown(now + 25 * 3600, now)).toBe("1d 1h");
    expect(formatCountdown(now + 49 * 3600, now)).toBe("2d 1h");
  });
});

describe("getTimezoneLabel and getMediaMetaLine", () => {
  test("formats whole-hour and half-hour offsets", () => {
    expect(getTimezoneLabel(420)).toBe("GMT+7");
    expect(getTimezoneLabel(-300)).toBe("GMT-5");
    expect(getTimezoneLabel(330)).toBe("GMT+5:30");
    expect(getTimezoneLabel(0)).toBe("GMT+0");
  });

  test("meta line joins only present parts, seasonYear beats startDate", () => {
    expect(getMediaMetaLine(media({ format: "TV", seasonYear: 2026 }))).toBe("TV · 2026");
    expect(getMediaMetaLine(media({ startDate: { year: 1998 } }))).toBe("1998");
    expect(getMediaMetaLine(media({ seasonYear: 2026, startDate: { year: 1998 } }))).toBe("2026");
    expect(getMediaMetaLine(media({}))).toBe("");
  });
});
