import { describe, expect, test } from "bun:test";

import {
  isMediaSearch,
  parseSearchParams,
  SEARCH_SORT_TO_API,
  searchHref,
} from "@/features/anime/lib/advanced-search";

describe("advanced search params", () => {
  test("defaults to all types, page one", () => {
    expect(parseSearchParams({})).toEqual({
      query: "",
      type: "all",
      page: 1,
      year: undefined,
      score: undefined,
      genre: undefined,
      format: undefined,
      status: undefined,
      sort: undefined,
    });
  });

  test("parses typed filters", () => {
    expect(
      parseSearchParams({
        q: "  attack  ",
        type: "MANGA",
        page: "2",
        year: "2020",
        score: "80",
        genre: "Action",
        format: "manhwa",
        status: "releasing",
        sort: "score",
      }),
    ).toEqual({
      query: "attack",
      type: "manga",
      page: 2,
      year: 2020,
      score: 80,
      genre: "Action",
      format: undefined,
      status: "RELEASING",
      sort: "score",
    });
  });

  test("drops invalid types and filters", () => {
    expect(
      parseSearchParams({
        type: "novel",
        page: "0",
        year: "1200",
        score: "200",
        genre: "NotAGenre",
        format: "nope",
        status: "nope",
        sort: "nope",
      }),
    ).toEqual({
      query: "",
      type: "all",
      page: 1,
      year: undefined,
      score: undefined,
      genre: undefined,
      format: undefined,
      status: undefined,
      sort: undefined,
    });
  });

  test("drops inherited object keys used as a sort", () => {
    for (const sort of ["constructor", "__proto__", "toString"]) {
      expect(parseSearchParams({ type: "anime", sort }).sort).toBeUndefined();
    }
  });

  test("keeps defaults out of the URL", () => {
    expect(searchHref({ query: "one piece", type: "all", page: 1 })).toBe("/search?q=one+piece");
    expect(searchHref({ query: "one piece", type: "manga", page: 2, genre: "Action" })).toBe(
      "/search?q=one+piece&type=manga&page=2&genre=Action",
    );
    expect(
      searchHref({
        query: "one piece",
        type: "anime",
        page: 1,
        format: "TV_SHORT",
        status: "FINISHED",
        sort: "popular",
      }),
    ).toBe("/search?q=one+piece&type=anime&format=tv_short&status=finished&sort=popular");
  });

  test("validates media filters per type and accepts canonical lowercase params", () => {
    expect(
      parseSearchParams({
        q: "one piece",
        type: "anime",
        format: "tv_short",
        status: "not_yet_released",
        sort: "newest",
      }),
    ).toMatchObject({
      format: "TV_SHORT",
      status: "NOT_YET_RELEASED",
      sort: "newest",
    });
    expect(parseSearchParams({ type: "anime", format: "manga" }).format).toBeUndefined();
    expect(parseSearchParams({ type: "manga", format: "MANGA" }).format).toBe("MANGA");
    expect(parseSearchParams({ type: "manga", format: "tv" }).format).toBeUndefined();
    expect(parseSearchParams({ type: "anime", genre: "sci-fi" }).genre).toBe("Sci-Fi");
  });

  test("parses the users type and drops media-only facets from it", () => {
    expect(parseSearchParams({ q: "kaizo", type: "users" }).type).toBe("users");
    expect(
      parseSearchParams({
        q: "kaizo",
        type: "users",
        genre: "Action",
        year: "2020",
        score: "80",
        format: "tv",
        status: "finished",
        sort: "popular",
      }),
    ).toEqual({
      query: "kaizo",
      type: "users",
      page: 1,
      year: undefined,
      score: undefined,
      genre: undefined,
      format: undefined,
      status: undefined,
      sort: undefined,
    });
    expect(searchHref({ query: "kaizo", type: "users", page: 1 })).toBe(
      "/search?q=kaizo&type=users",
    );
  });

  test("maps search sort aliases to AniList MediaSort values", () => {
    expect(SEARCH_SORT_TO_API).toEqual({
      score: "SCORE_DESC",
      popular: "POPULARITY_DESC",
      newest: "START_DATE_DESC",
      favourites: "FAVOURITES_DESC",
      title: "TITLE_ROMAJI",
    });
  });

  test("recognises media result types", () => {
    expect(isMediaSearch("anime")).toBe(true);
    expect(isMediaSearch("manga")).toBe(true);
    expect(isMediaSearch("characters")).toBe(false);
  });
});
