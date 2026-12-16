import { describe, expect, test } from "bun:test";

import {
  getActiveFilters,
  getFacetFilterCount,
  getFilterState,
} from "@/features/anime/lib/filter-constants";
import {
  buildFilterHash,
  filterParamValue,
  formatsForMediaType,
  isSameFilterParam,
  normalizeFilters,
  readFilters,
} from "@/features/anime/lib/filter-core";
import {
  MAX_GENRE_FILTERS,
  MAX_SEARCH_CHARS,
  MAX_TAG_CHARS,
  MAX_TAG_FILTERS,
} from "@/features/anime/lib/filter-limits";
import { GENRES } from "@/features/anime/lib/genres";
import { parseFilters } from "@/features/anime/lib/parse-filters";

/**
 * The two doors must agree.
 *
 * `parseFilters` (Server Component) and `getFilterState` (client sidebar) used
 * to validate independently. These cases pin the contract: any query string
 * must produce the same filter set on both sides, so the grid and the sidebar
 * can never disagree about what is filtered.
 */

type Query = Record<string, string | string[] | undefined>;

/** A `get/getAll` source over a plain record, the way useSearchParams behaves. */
function urlSource(query: Query) {
  const list = (value: string | string[] | undefined): string[] =>
    Array.isArray(value) ? value : value === undefined ? [] : [value];
  return {
    get: (name: string) => {
      const value = query[name];
      if (typeof value === "string") return value;
      return Array.isArray(value) ? (value[0] ?? null) : null;
    },
    getAll: (name: string) => list(query[name]),
  };
}

function expectAgreement(query: Query) {
  const server = parseFilters(query);
  const client = getFilterState(urlSource(query));

  const serverView = {
    genre: server.genre ?? [],
    tag: server.tag ?? [],
    genreExclude: server.genreExclude ?? [],
    tagExclude: server.tagExclude ?? [],
    format: server.format ?? [],
    status: server.status ?? [],
    formatExclude: server.formatExclude ?? [],
    statusExclude: server.statusExclude ?? [],
    season: server.season ?? "",
    year: server.year === undefined ? "" : String(server.year),
    country: server.country ?? "",
    sort: server.sort ?? "",
    score: server.score === undefined ? "" : String(server.score),
    popularity: server.popularity === undefined ? "" : String(server.popularity),
    scoreMax: server.scoreMax === undefined ? "" : String(server.scoreMax),
    popularityMax: server.popularityMax === undefined ? "" : String(server.popularityMax),
    length: server.length ?? "",
    source: server.sources ?? [],
    tagRank: server.tagRank === undefined ? "" : String(server.tagRank),
    provider: server.provider === undefined ? "" : String(server.provider),
    studio: server.studioId === undefined ? "" : String(server.studioId),
    character: server.characterId === undefined ? "" : String(server.characterId),
    decade: server.decade === undefined ? "" : String(server.decade),
    search: server.search ?? "",
    isAdult: server.isAdult === true,
  };

  expect(client).toEqual(serverView);
  return server;
}

describe("parseFilters and getFilterState agree", () => {
  test("on an empty query", () => {
    expect(expectAgreement({})).toEqual({});
  });

  test("on a full single-value query", () => {
    const filters = expectAgreement({
      genre: "Action",
      format: "TV",
      status: "RELEASING",
      season: "SUMMER",
      year: "2026",
      country: "JP",
      search: "attack",
      isAdult: "true",
    });
    expect(filters).toEqual({
      genre: ["Action"],
      format: ["TV"],
      status: ["RELEASING"],
      season: "SUMMER",
      year: 2026,
      country: "JP",
      search: "attack",
      isAdult: true,
    });
  });

  test("on repeated params", () => {
    const filters = expectAgreement({
      format: ["TV", "MOVIE"],
      status: ["RELEASING", "FINISHED"],
    });
    expect(filters.format).toEqual(["TV", "MOVIE"]);
    expect(filters.status).toEqual(["RELEASING", "FINISHED"]);
  });

  test("on values that are invalid for their key", () => {
    expect(expectAgreement({ format: "NOT_A_FORMAT", status: "NOPE" })).toEqual({});
    expect(expectAgreement({ season: "MONSOON" })).toEqual({});
    expect(expectAgreement({ country: "ZZ" })).toEqual({});
    expect(expectAgreement({ year: "1200" })).toEqual({});
    expect(expectAgreement({ year: "20x6" })).toEqual({});
  });

  test("on isAdult=false being an explicit value, not absent", () => {
    expect(expectAgreement({ isAdult: "false" })).toEqual({ isAdult: false });
    expect(expectAgreement({ isAdult: "yes" })).toEqual({});
  });

  test("on duplicate values, keeping first-seen order", () => {
    expect(expectAgreement({ format: ["TV", "TV", "MOVIE"] }).format).toEqual(["TV", "MOVIE"]);
  });

  test("on lowercase enum params", () => {
    const filters = expectAgreement({
      genre: ["action", "sci-fi"],
      format: ["tv_short"],
      status: ["not_yet_released"],
      season: "summer",
      country: "jp",
    });
    expect(filters).toEqual({
      genre: ["Action", "Sci-Fi"],
      format: ["TV_SHORT"],
      status: ["NOT_YET_RELEASED"],
      season: "SUMMER",
      country: "JP",
    });
  });

  test("on manga formats", () => {
    const filters = expectAgreement({ format: ["manga", "one_shot"] });
    expect(filters.format).toEqual(["MANGA", "ONE_SHOT"]);
  });

  test("on tags", () => {
    const filters = expectAgreement({ tag: ["Time Skip", "Isekai", "Time Skip"] });
    expect(filters.tag).toEqual(["Time Skip", "Isekai"]);
  });

  test("on advanced filters", () => {
    const filters = expectAgreement({
      sort: "score",
      score: "80",
      popularity: "10000",
      length: "medium",
      source: "manga",
      decade: "2010",
    });
    expect(filters).toEqual({
      sort: "SCORE_DESC",
      score: 80,
      popularity: 10000,
      length: "medium",
      sources: ["MANGA"],
      decade: 2010,
    });
  });

  test("on range, provider, and multi-source filters", () => {
    const filters = expectAgreement({
      scoreMax: "90",
      popularityMax: "50000",
      tagRank: "70",
      provider: "5",
      source: ["manga", "light_novel", "MANGA"],
      tag: "Isekai",
    });
    expect(filters).toEqual({
      scoreMax: 90,
      popularityMax: 50000,
      tagRank: 70,
      provider: 5,
      sources: ["MANGA", "LIGHT_NOVEL"],
      tag: ["Isekai"],
    });
  });

  test("on the new sort aliases", () => {
    expect(expectAgreement({ sort: "favourites" }).sort).toBe("FAVOURITES_DESC");
    expect(expectAgreement({ sort: "title" }).sort).toBe("TITLE_ROMAJI");
    expect(expectAgreement({ sort: "updated" }).sort).toBe("UPDATED_AT_DESC");
    expect(expectAgreement({ sort: "ended" }).sort).toBe("END_DATE_DESC");
    expect(expectAgreement({ sort: "episodes" }).sort).toBe("EPISODES_DESC");
    expect(expectAgreement({ sort: "chapters" }).sort).toBe("CHAPTERS_DESC");
    expect(expectAgreement({ sort: "volumes" }).sort).toBe("VOLUMES_DESC");
    expect(expectAgreement({ sort: "duration" }).sort).toBe("DURATION_DESC");
  });

  test("on exclusion filters", () => {
    const filters = expectAgreement({
      genre: "Action",
      formatExclude: ["tv_short", "OVA", "NOT_A_FORMAT"],
      statusExclude: ["CANCELLED", "finished", "NOPE"],
      genreExclude: ["comedy", "Drama", "bogus-genre"],
      tagExclude: ["Isekai", "Isekai"],
    });
    expect(filters).toEqual({
      genre: ["Action"],
      formatExclude: ["TV_SHORT", "OVA"],
      statusExclude: ["CANCELLED", "FINISHED"],
      genreExclude: ["Comedy", "Drama"],
      tagExclude: ["Isekai"],
    });
    expect(filterParamValue("genreExclude", "Comedy")).toBe("comedy");
    expect(filterParamValue("formatExclude", "TV_SHORT")).toBe("tv_short");
    expect(filterParamValue("statusExclude", "NOT_YET_RELEASED")).toBe("not_yet_released");
    // Exclusions survive a normalize round-trip (Server Action boundary).
    expect(normalizeFilters(filters).genreExclude).toEqual(["Comedy", "Drama"]);
    expect(normalizeFilters(filters).tagExclude).toEqual(["Isekai"]);
    expect(normalizeFilters(filters).formatExclude).toEqual(["TV_SHORT", "OVA"]);
    expect(normalizeFilters(filters).statusExclude).toEqual(["CANCELLED", "FINISHED"]);

    const state = getFilterState(urlSource({ formatExclude: "tv", statusExclude: "hiatus" }));
    expect(getActiveFilters(state)).toEqual([
      { key: "formatExclude", label: "Not TV", value: "TV" },
      { key: "statusExclude", label: "Not Hiatus", value: "HIATUS" },
    ]);
    expect(getFacetFilterCount(state)).toBe(2);
  });

  test("on exclusion values that are invalid for their key", () => {
    expect(expectAgreement({ formatExclude: "NOPE", statusExclude: "LIVE" })).toEqual({});
    expect(expectAgreement({ formatExclude: ["MANGA", "TV"] }).formatExclude).toEqual([
      "MANGA",
      "TV",
    ]);
  });

  test("on studio and character catalog filters", () => {
    expect(expectAgreement({ studio: "858" })).toEqual({ studioId: 858 });
    expect(expectAgreement({ character: "40" })).toEqual({ characterId: 40 });
    expect(expectAgreement({ studio: "0", character: "abc" })).toEqual({});
    expect(buildFilterHash({ studioId: 858 })).toBe("studio=858");
    expect(normalizeFilters({ studioId: 858 }).studioId).toBe(858);
  });

  test("drops invalid range, provider, and tag-rank filters", () => {
    expect(
      expectAgreement({ scoreMax: "120", popularityMax: "0", tagRank: "101", provider: "abc" }),
    ).toEqual({});
    expect(expectAgreement({ provider: "0" })).toEqual({});
  });

  test("drops invalid advanced filters", () => {
    expect(
      expectAgreement({
        sort: "random",
        score: "120",
        popularity: "0",
        length: "epic",
        source: "book",
        decade: "2005",
      }),
    ).toEqual({});
  });

  test("on empty and whitespace-only values", () => {
    expect(expectAgreement({ genre: "", search: "   " })).toEqual({});
  });

  test("on a search that needs trimming", () => {
    expect(expectAgreement({ search: "  attack  " }).search).toBe("attack");
  });

  test("repeated scalar params resolve to their first value on both sides", () => {
    expect(expectAgreement({ year: ["2020", "2021"], sort: ["score", "popular"] })).toEqual({
      year: 2020,
      sort: "SCORE_DESC",
    });
  });
});

describe("readFilters", () => {
  test("keeps format vocabularies separate by media type", () => {
    expect(formatsForMediaType("ANIME")).toEqual([
      "TV",
      "TV_SHORT",
      "MOVIE",
      "SPECIAL",
      "OVA",
      "ONA",
      "MUSIC",
    ]);
    expect(formatsForMediaType("MANGA")).toEqual(["MANGA", "NOVEL", "ONE_SHOT"]);
  });

  test("ignores unknown params entirely", () => {
    expect(readFilters(urlSource({ studio: "Mappa", sort: "random" }))).toEqual({});
  });

  test("rejects a year that is well-formed but out of range", () => {
    expect(readFilters(urlSource({ year: "1899" })).year).toBeUndefined();
    expect(readFilters(urlSource({ year: "2101" })).year).toBeUndefined();
    expect(readFilters(urlSource({ year: "1900" })).year).toBe(1900);
    expect(readFilters(urlSource({ year: "2100" })).year).toBe(2100);
  });

  test("only accepts AniList's closed genre vocabulary", () => {
    expect(readFilters(urlSource({ genre: ["Action", "NotAGenre", "Sci-Fi"] })).genre).toEqual([
      "Action",
      "Sci-Fi",
    ]);
  });

  test("caps free-text values so cache keys stay bounded", () => {
    const search = "x".repeat(MAX_SEARCH_CHARS + 50);
    const genres = GENRES.slice(0, MAX_GENRE_FILTERS + 3);

    expect(readFilters(urlSource({ search })).search).toBe("x".repeat(MAX_SEARCH_CHARS));
    expect(readFilters(urlSource({ genre: [...genres] })).genre).toHaveLength(MAX_GENRE_FILTERS);
  });

  test("caps tags and drops oversized values", () => {
    const tags = Array.from({ length: MAX_TAG_FILTERS + 1 }, (_, index) => `tag-${index}`);
    expect(readFilters(urlSource({ tag: tags })).tag).toHaveLength(MAX_TAG_FILTERS);
    expect(readFilters(urlSource({ tag: "x".repeat(MAX_TAG_CHARS + 1) })).tag).toBeUndefined();
    expect(readFilters(urlSource({ tag: ["Time Skip", "Time Skip"] })).tag).toEqual(["Time Skip"]);
  });

  test("accepts either spelling and emits one canonical value", () => {
    expect(readFilters(urlSource({ genre: ["Action", "action", "ACTION"] })).genre).toEqual([
      "Action",
    ]);
    expect(readFilters(urlSource({ format: ["TV", "tv", "Tv"] })).format).toEqual(["TV"]);
    expect(readFilters(urlSource({ status: ["FINISHED", "finished"] })).status).toEqual([
      "FINISHED",
    ]);
    expect(readFilters(urlSource({ season: "summer" })).season).toBe("SUMMER");
    expect(readFilters(urlSource({ country: "jp" })).country).toBe("JP");
    expect(readFilters(urlSource({ format: "tv-short" })).format).toBeUndefined();
    expect(
      readFilters(urlSource({ formatExclude: ["tv", "TV_SHORT"], statusExclude: "hiatus" })),
    ).toMatchObject({
      formatExclude: ["TV", "TV_SHORT"],
      statusExclude: ["HIATUS"],
    });
  });

  test("normalizes action arguments as untrusted data", () => {
    expect(normalizeFilters(null)).toEqual({});
    expect(normalizeFilters("genre=Action")).toEqual({});
    expect(
      normalizeFilters({
        genre: ["Action", 7, { evil: true }, "BadGenre"],
        format: ["TV", "NOPE"],
        formatExclude: ["OVA", "BOGUS"],
        statusExclude: "HIATUS",
        season: "SUMMER",
        year: 2026,
        country: "JP",
        search: `  ${"y".repeat(MAX_SEARCH_CHARS + 10)}  `,
        isAdult: true,
        studio: "Mappa",
      }),
    ).toEqual({
      genre: ["Action"],
      format: ["TV"],
      formatExclude: ["OVA"],
      statusExclude: ["HIATUS"],
      season: "SUMMER",
      year: 2026,
      country: "JP",
      search: "y".repeat(MAX_SEARCH_CHARS),
      isAdult: true,
    });

    // Explicit false is meaningful and must survive the round trip.
    expect(normalizeFilters({ isAdult: false })).toEqual({ isAdult: false });
  });
});

describe("filterParamValue", () => {
  test("writes enum filters lowercase and leaves free text alone", () => {
    expect(filterParamValue("genre", "Sci-Fi")).toBe("sci-fi");
    expect(filterParamValue("genre", "Slice of Life")).toBe("slice of life");
    expect(filterParamValue("format", "TV_SHORT")).toBe("tv_short");
    expect(filterParamValue("status", "NOT_YET_RELEASED")).toBe("not_yet_released");
    expect(filterParamValue("formatExclude", "TV_SHORT")).toBe("tv_short");
    expect(filterParamValue("statusExclude", "NOT_YET_RELEASED")).toBe("not_yet_released");
    expect(filterParamValue("season", "SUMMER")).toBe("summer");
    expect(filterParamValue("country", "JP")).toBe("jp");
    expect(filterParamValue("length", "very-long")).toBe("very-long");
    expect(filterParamValue("source", "LIGHT_NOVEL")).toBe("light_novel");
    expect(filterParamValue("sort", "SCORE_DESC")).toBe("score");
    expect(filterParamValue("search", "Attack on Titan")).toBe("Attack on Titan");
    expect(filterParamValue("year", "2026")).toBe("2026");
  });

  test("compares enum params case-insensitively so a chip can remove its param", () => {
    expect(isSameFilterParam("format", "tv", "TV")).toBe(true);
    expect(isSameFilterParam("format", "tv_short", "TV_SHORT")).toBe(true);
    expect(isSameFilterParam("formatExclude", "tv", "TV")).toBe(true);
    expect(isSameFilterParam("statusExclude", "hiatus", "HIATUS")).toBe(true);
    expect(isSameFilterParam("genre", "sci-fi", "Sci-Fi")).toBe(true);
    expect(isSameFilterParam("season", "summer", "SUMMER")).toBe(true);
    expect(isSameFilterParam("country", "jp", "JP")).toBe(true);
    expect(isSameFilterParam("search", "attack", "Attack")).toBe(false);
  });
});

describe("buildFilterHash", () => {
  test("is empty for no filters", () => {
    expect(buildFilterHash({})).toBe("");
  });

  test("ignores key order and list order", () => {
    const a = buildFilterHash({ genre: ["Action", "Comedy"], format: ["TV"] });
    const b = buildFilterHash({ format: ["TV"], genre: ["Comedy", "Action"] });
    expect(a).toBe(b);
  });

  test("includes tags", () => {
    expect(buildFilterHash({ tag: ["Time Skip"] })).toBe("tag=Time%20Skip");
  });

  test("includes advanced filters", () => {
    expect(
      buildFilterHash({
        sort: "SCORE_DESC",
        score: 80,
        popularity: 10_000,
        length: "medium",
        sources: ["MANGA"],
        decade: 2010,
      }),
    ).toBe("decade=2010;length=medium;popularity=10000;score=80;sort=SCORE_DESC;source=MANGA");
  });

  test("includes ranges, provider, tag rank, and multi-source filters", () => {
    const hash = buildFilterHash({
      scoreMax: 90,
      popularityMax: 50_000,
      tagRank: 70,
      provider: 5,
      sources: ["MANGA", "LIGHT_NOVEL"],
    });
    expect(hash).toContain("scoreMax=90");
    expect(hash).toContain("popularityMax=50000");
    expect(hash).toContain("tagRank=70");
    expect(hash).toContain("provider=5");
    expect(hash).toContain("source=LIGHT_NOVEL,MANGA");
    // List order never changes the hash.
    expect(buildFilterHash({ sources: ["LIGHT_NOVEL", "MANGA"] })).toBe(
      buildFilterHash({ sources: ["MANGA", "LIGHT_NOVEL"] }),
    );
  });

  test("hash distinguishes inclusions from exclusions", () => {
    expect(buildFilterHash({ genre: ["Comedy"] })).not.toBe(
      buildFilterHash({ genreExclude: ["Comedy"] }),
    );
    expect(buildFilterHash({ genreExclude: ["Comedy", "Drama"] })).toBe(
      buildFilterHash({ genreExclude: ["Drama", "Comedy"] }),
    );
    expect(buildFilterHash({ tagExclude: ["Isekai"] })).toBe("tagExclude=Isekai");
    expect(buildFilterHash({ format: ["TV"] })).not.toBe(
      buildFilterHash({ formatExclude: ["TV"] }),
    );
    expect(buildFilterHash({ status: ["FINISHED"] })).not.toBe(
      buildFilterHash({ statusExclude: ["FINISHED"] }),
    );
    expect(buildFilterHash({ formatExclude: ["TV", "OVA"] })).toBe(
      buildFilterHash({ formatExclude: ["OVA", "TV"] }),
    );
    expect(buildFilterHash({ statusExclude: ["HIATUS"] })).toBe("statusExclude=HIATUS");
  });

  test("normalizeFilters accepts both sources spellings", () => {
    expect(normalizeFilters({ sources: ["MANGA"] }).sources).toEqual(["MANGA"]);
    expect(normalizeFilters({ source: "manga" }).sources).toEqual(["MANGA"]);
    expect(normalizeFilters({ sources: ["bogus"] }).sources).toBeUndefined();
  });

  test("normalizeFilters keeps API sort values and accepts URL aliases", () => {
    expect(normalizeFilters({ sort: "SCORE_DESC" }).sort).toBe("SCORE_DESC");
    expect(normalizeFilters({ sort: "score" }).sort).toBe("SCORE_DESC");
    expect(normalizeFilters({ sort: "NOPE" }).sort).toBeUndefined();
  });

  test("distinguishes different filter sets", () => {
    expect(buildFilterHash({ genre: ["Action"] })).not.toBe(buildFilterHash({ genre: ["Drama"] }));
    expect(buildFilterHash({ isAdult: false })).not.toBe(buildFilterHash({ isAdult: true }));
    expect(buildFilterHash({ isAdult: false })).not.toBe(buildFilterHash({}));
  });

  test("encodes values so a comma cannot forge a second entry", () => {
    const hash = buildFilterHash({ search: "a,b" });
    expect(hash).toBe("search=a%2Cb");
  });

  test("distinguishes a year from its string form", () => {
    expect(buildFilterHash({ year: 2026 })).toBe("year=2026");
  });
});
