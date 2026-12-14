import { describe, expect, test } from "bun:test";

import { isMediaSearch, parseSearchParams, searchHref } from "@/features/anime/lib/advanced-search";

describe("advanced search params", () => {
  test("defaults to all types, page one", () => {
    expect(parseSearchParams({})).toEqual({
      query: "",
      type: "all",
      page: 1,
      year: undefined,
      score: undefined,
      genre: undefined,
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
      }),
    ).toEqual({
      query: "attack",
      type: "manga",
      page: 2,
      year: 2020,
      score: 80,
      genre: "Action",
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
      }),
    ).toEqual({
      query: "",
      type: "all",
      page: 1,
      year: undefined,
      score: undefined,
      genre: undefined,
    });
  });

  test("keeps defaults out of the URL", () => {
    expect(searchHref({ query: "one piece", type: "all", page: 1 })).toBe("/search?q=one+piece");
    expect(searchHref({ query: "one piece", type: "manga", page: 2, genre: "Action" })).toBe(
      "/search?q=one+piece&type=manga&page=2&genre=Action",
    );
  });

  test("parses the users type", () => {
    expect(parseSearchParams({ q: "kaizo", type: "users" }).type).toBe("users");
    expect(searchHref({ query: "kaizo", type: "users", page: 1 })).toBe(
      "/search?q=kaizo&type=users",
    );
  });

  test("recognises media result types", () => {
    expect(isMediaSearch("anime")).toBe(true);
    expect(isMediaSearch("manga")).toBe(true);
    expect(isMediaSearch("characters")).toBe(false);
  });
});
