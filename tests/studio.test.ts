import { describe, expect, test } from "bun:test";

import { parseStudioParams, studioPageHref, studioSortToApi } from "@/features/anime/lib/studio";

describe("studio params", () => {
  test("defaults to popular main productions", () => {
    expect(parseStudioParams({})).toEqual({ sort: "popular", page: 1, all: false });
  });

  test("reads sort, page, and all credits", () => {
    expect(parseStudioParams({ sort: "score", page: "3", credits: "all" })).toEqual({
      sort: "score",
      page: 3,
      all: true,
    });
  });

  test("drops invalid values", () => {
    expect(parseStudioParams({ sort: "random", page: "0", credits: "nope" })).toEqual({
      sort: "popular",
      page: 1,
      all: false,
    });
  });

  test("keeps defaults out of the URL", () => {
    expect(studioPageHref(14, { sort: "popular", page: 1, all: false })).toBe("/studio/14");
    expect(studioPageHref(14, { sort: "score", page: 2, all: true })).toBe(
      "/studio/14?sort=score&page=2&credits=all",
    );
    expect(studioPageHref(14, { sort: "score", page: 2, all: true }, "MAPPA")).toBe(
      "/studio/14/mappa?sort=score&page=2&credits=all",
    );
  });

  test("maps sort params to AniList sorts", () => {
    expect(studioSortToApi("popular")).toBe("POPULARITY_DESC");
    expect(studioSortToApi("score")).toBe("SCORE_DESC");
    expect(studioSortToApi("newest")).toBe("START_DATE_DESC");
    expect(studioSortToApi("oldest")).toBe("START_DATE");
  });
});
