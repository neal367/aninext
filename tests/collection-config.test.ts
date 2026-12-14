import { describe, expect, test } from "bun:test";

import {
  COLLECTION_NAV_ITEMS,
  COLLECTIONS,
  MANGA_COLLECTION_NAV_ITEMS,
  MANGA_COLLECTIONS,
  getCollectionConfig,
  getCollectionMetadata,
} from "@/features/anime/lib/collection-config";

const SEASON = { season: "WINTER", seasonYear: 2026 } as const;

describe("getCollectionConfig", () => {
  test("merges the caller-resolved season into popular", () => {
    const config = getCollectionConfig("popular", SEASON);

    expect(config.season).toBe("WINTER");
    expect(config.seasonYear).toBe(2026);
    expect(config.sort).toEqual(["POPULARITY_DESC"]);
  });

  test("ignores a passed season for every other collection", () => {
    const config = getCollectionConfig("trending", SEASON);

    expect(config.season).toBeUndefined();
    expect(config.seasonYear).toBeUndefined();
    expect(config.sort).toEqual(["TRENDING_DESC"]);
  });

  test("fails loudly when popular is called without a season", () => {
    // A cached body must never resolve the season itself: the clock read would
    // be frozen into the cache entry.
    expect(() => getCollectionConfig("popular")).toThrow(/request-resolved current season/);
  });

  test("covers every collection in the nav", () => {
    const navIds = COLLECTION_NAV_ITEMS.map((item) => item.id).sort();
    expect(navIds.map(String)).toEqual(Object.keys(COLLECTIONS).sort());
    expect(new Set(COLLECTION_NAV_ITEMS.map((item) => item.label)).size).toBe(
      COLLECTION_NAV_ITEMS.length,
    );
  });

  test("manga popular needs no season and keeps its sort", () => {
    const config = getCollectionConfig("popular", undefined, "MANGA");

    expect(config.season).toBeUndefined();
    expect(config.seasonYear).toBeUndefined();
    expect(config.sort).toEqual(["POPULARITY_DESC"]);
  });

  test("covers every manga collection in the manga nav", () => {
    const navIds = MANGA_COLLECTION_NAV_ITEMS.map((item) => item.id).sort();
    expect(navIds.map(String)).toEqual(Object.keys(MANGA_COLLECTIONS).sort());
    expect(new Set(MANGA_COLLECTION_NAV_ITEMS.map((item) => item.label)).size).toBe(
      MANGA_COLLECTION_NAV_ITEMS.length,
    );
  });
});

describe("getCollectionMetadata", () => {
  test("canonicalizes to the collection route", () => {
    const metadata = getCollectionMetadata("seasonal");

    expect(metadata.alternates).toEqual({ canonical: "/anime/seasonal" });
    expect(metadata.openGraph).toMatchObject({ type: "website" });
  });

  test("canonicalizes manga collections to the manga route", () => {
    const metadata = getCollectionMetadata("newest", "MANGA");

    expect(metadata.alternates).toEqual({ canonical: "/manga/newest" });
  });
});
