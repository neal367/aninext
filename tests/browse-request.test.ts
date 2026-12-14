import { describe, expect, test } from "bun:test";

import {
  BROWSE_DEFAULT_PAGE_SIZE,
  BROWSE_PAGE_MAX,
  BROWSE_PAGE_SIZE_MAX,
  clampBrowsePage,
  clampBrowsePageSize,
  isAnimeCollection,
  isMangaCollection,
  resolveBrowseRequest,
} from "@/features/anime/lib/browse-request";

describe("isAnimeCollection", () => {
  test("accepts every configured collection", () => {
    for (const collection of [
      "trending",
      "popular",
      "top100",
      "upcoming",
      "alltimepopular",
      "seasonal",
    ]) {
      expect(isAnimeCollection(collection)).toBe(true);
    }
  });

  test("rejects unknown, inherited, and non-string values", () => {
    expect(isAnimeCollection("toString")).toBe(false);
    expect(isAnimeCollection("__proto__")).toBe(false);
    expect(isAnimeCollection("nope")).toBe(false);
    expect(isAnimeCollection(42)).toBe(false);
    expect(isAnimeCollection(null)).toBe(false);
  });
});

describe("isMangaCollection", () => {
  test("accepts every manga collection and rejects anime-only ones", () => {
    for (const collection of ["trending", "popular", "top100", "upcoming", "newest"]) {
      expect(isMangaCollection(collection)).toBe(true);
    }
    expect(isMangaCollection("seasonal")).toBe(false);
    expect(isMangaCollection("alltimepopular")).toBe(false);
  });
});

describe("browse pagination clamps", () => {
  test("normalizes page numbers into the supported range", () => {
    expect(clampBrowsePage(0)).toBe(1);
    expect(clampBrowsePage(-10)).toBe(1);
    expect(clampBrowsePage(3.9)).toBe(3);
    expect(clampBrowsePage(BROWSE_PAGE_MAX + 1)).toBe(BROWSE_PAGE_MAX);
    expect(clampBrowsePage(Number.NaN)).toBe(1);
    expect(clampBrowsePage("12")).toBe(1);
  });

  test("normalizes page sizes to AniList's limit", () => {
    expect(clampBrowsePageSize(undefined)).toBe(BROWSE_DEFAULT_PAGE_SIZE);
    expect(clampBrowsePageSize(0)).toBe(1);
    expect(clampBrowsePageSize(50)).toBe(50);
    expect(clampBrowsePageSize(10_000)).toBe(BROWSE_PAGE_SIZE_MAX);
  });
});

describe("resolveBrowseRequest", () => {
  test("returns a safe request for valid arguments", () => {
    expect(resolveBrowseRequest("trending", 2, 25)).toEqual({
      collection: "trending",
      page: 2,
      perPage: 25,
      mediaType: "ANIME",
    });
  });

  test("returns a safe manga request", () => {
    expect(resolveBrowseRequest("newest", 2, 25, "MANGA")).toEqual({
      collection: "newest",
      page: 2,
      perPage: 25,
      mediaType: "MANGA",
    });
    expect(resolveBrowseRequest("seasonal", 1, 25, "MANGA")).toBeNull();
  });

  test("rejects an unknown collection instead of reaching the query layer", () => {
    expect(resolveBrowseRequest("admin", 1, 25)).toBeNull();
    expect(resolveBrowseRequest(null, 1, 25)).toBeNull();
  });
});
