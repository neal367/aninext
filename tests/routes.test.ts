import { describe, expect, test } from "bun:test";

import {
  getCollectionIds,
  getCollectionMetadata,
  parseCollection,
} from "@/features/anime/lib/collection-config";
import { facetMetadata, parseFacet } from "@/features/anime/lib/facets";
import {
  isReservedMediaSubpage,
  mediaSubpageSuffix,
  parseMediaSubpage,
} from "@/features/anime/lib/media-subpages";
import { parseUserTab, userTabMetadata } from "@/features/anime/lib/user-tabs";
import { collectionIdPattern, isBrowseCollectionPath } from "@/lib/collection-routes";
import {
  animeHref,
  characterHref,
  franchiseHref,
  mangaHref,
  mediaHref,
  staffHref,
  studioHref,
} from "@/lib/routes";

const COLLECTION_IDS_FOR_TEST = {
  anime: ["trending", "popular", "top100", "upcoming", "alltimepopular", "seasonal"],
  manga: ["trending", "popular", "top100", "upcoming", "newest"],
} as const;

describe("unified route param helpers", () => {
  test("collection ids validate per media type without overlapping seasonal", () => {
    expect(getCollectionIds("ANIME")).toContain("seasonal");
    expect(getCollectionIds("MANGA")).not.toContain("seasonal");
    expect(parseCollection("trending")).toBe("trending");
    expect(parseCollection("newest", "MANGA")).toBe("newest");
    expect(parseCollection("newest", "ANIME")).toBeNull();
    expect(parseCollection("seasonal", "MANGA")).toBeNull();
    expect(parseCollection("unknown", "ANIME")).toBeNull();
    expect(collectionIdPattern("ANIME").split("|")).toEqual([...COLLECTION_IDS_FOR_TEST.anime]);
    expect(collectionIdPattern("MANGA").split("|")).toEqual([...COLLECTION_IDS_FOR_TEST.manga]);
    expect(isBrowseCollectionPath("/anime/trending")).toBe(true);
    expect(isBrowseCollectionPath("/manga/newest")).toBe(true);
    expect(isBrowseCollectionPath("/anime/21")).toBe(false);
    expect(isBrowseCollectionPath("/anime/trending/extra")).toBe(false);
    expect(getCollectionMetadata("top100", "MANGA").alternates).toEqual({
      canonical: "/manga/top100",
    });
  });

  test("facet landing route parses and preserves canonical paths", () => {
    expect(parseFacet("genre")).toBe("genre");
    expect(parseFacet("tag")).toBe("tag");
    expect(parseFacet("anime")).toBeNull();
    expect(facetMetadata("genre", "Action")?.alternates).toEqual({
      canonical: "/genre/Action",
    });
    expect(facetMetadata("country", "jp")?.alternates).toEqual({ canonical: "/country/jp" });
    expect(facetMetadata("format", "TV_SHORT")?.alternates).toEqual({
      canonical: "/format/tv_short",
    });
    expect(facetMetadata("source", "light_novel")?.alternates).toEqual({
      canonical: "/source/light_novel",
    });
    expect(facetMetadata("year", "2020")?.alternates).toEqual({ canonical: "/year/2020" });
    expect(facetMetadata("decade", "2010")?.alternates).toEqual({ canonical: "/decade/2010" });
    expect(facetMetadata("tag", "Isekai")?.alternates).toEqual({
      canonical: "/tag/Isekai",
    });
    expect(facetMetadata("genre", "Not Genre")).toBeNull();
    expect(facetMetadata("year", "99")).toBeNull();
    expect(facetMetadata("tag", "")).toBeNull();
  });

  test("media subpages reject episodes on manga and keep metadata labels", () => {
    expect(parseMediaSubpage("cast", "ANIME")).toBe("cast");
    expect(parseMediaSubpage("episodes", "ANIME")).toBe("episodes");
    expect(parseMediaSubpage("episodes", "MANGA")).toBeNull();
    expect(parseMediaSubpage("unknown", "ANIME")).toBeNull();
    expect(isReservedMediaSubpage("episodes")).toBe(true);
    expect(isReservedMediaSubpage("one-piece")).toBe(false);
    expect(mediaSubpageSuffix("ANIME", "franchise").label).toBe("watch order");
    expect(mediaSubpageSuffix("MANGA", "franchise").label).toBe("read order");
    expect(mediaSubpageSuffix("MANGA", "cast").description("One Piece")).toBe(
      "Characters of One Piece.",
    );
  });

  test("detail href builders append readable slugs and keep subpages id-based", () => {
    expect(animeHref(21, "One Piece")).toBe("/anime/21/one-piece");
    expect(mangaHref(30013, "One Piece")).toBe("/manga/30013/one-piece");
    expect(mediaHref({ id: 21, type: "MANGA", title: { english: "One Piece" } })).toBe(
      "/manga/21/one-piece",
    );
    expect(mediaHref({ id: 22, title: { romaji: "Cowboy Bebop" } })).toBe("/anime/22/cowboy-bebop");
    expect(animeHref(5, "Cast")).toBe("/anime/5/cast-title");
    expect(characterHref(40, "Monkey D. Luffy")).toBe("/character/40/monkey-d-luffy");
    expect(staffHref(96881, "Eiichirou Oda")).toBe("/staff/96881/eiichirou-oda");
    expect(studioHref(14, "MAPPA")).toBe("/studio/14/mappa");
    expect(franchiseHref(21)).toBe("/anime/21/franchise");
  });

  test("user tabs parse and keep noindex only on activity", () => {
    expect(parseUserTab("activity")).toBe("activity");
    expect(parseUserTab("favourites")).toBe("favourites");
    expect(parseUserTab("followers")).toBeNull();
    expect(userTabMetadata("Rei", "activity").robots).toEqual({ index: false, follow: true });
    expect(userTabMetadata("Rei", "favourites").alternates).toEqual({
      canonical: "/user/Rei/favourites",
    });
  });
});
