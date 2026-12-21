import { afterAll, describe, expect, mock, test } from "bun:test";

import { AniListError } from "@/lib/anilist-errors";

/**
 * Cold-render origin-call budgets for the primary page data loaders.
 *
 * This runs the real query modules with the transport (`anilistFetch`), Next's
 * cache runtime, and schema parsing mocked to identity. It answers the one
 * question unit tests of the scheduler cannot: how many AniList requests does a
 * page's data layer ask for when every cache is empty?
 *
 * The budgets are upper bounds. If a future change batches two reads into one
 * request, the test keeps passing; if a feature adds an N+1 fetch, it fails.
 */
void mock.module("server-only", () => ({}));
let cacheTags: string[] = [];
void mock.module("next/cache", () => ({
  cacheLife: () => {},
  cacheTag: (...values: string[]) => {
    cacheTags.push(values.join("|"));
  },
}));

const pageInfo = { total: 0, hasNextPage: false };
const favouritesGroup = { nodes: [], pageInfo };

// A permissive identity fixture: schema transforms are bypassed, so every
// loader sees the fields it post-processes without pulling in real payloads.
const fixture = {
  Page: {
    media: [],
    characters: [],
    staff: [],
    studios: [],
    users: [],
    mediaList: [],
    activities: [],
    reviews: [],
    pageInfo,
  },
  Media: null,
  User: {
    id: 1,
    name: "budget",
    favourites: {
      anime: favouritesGroup,
      manga: favouritesGroup,
      characters: favouritesGroup,
      staff: favouritesGroup,
      studios: favouritesGroup,
    },
    statistics: {
      anime: { count: 0, meanScore: 0, statuses: [], releaseYears: [] },
      manga: { count: 0, meanScore: 0, statuses: [], releaseYears: [] },
    },
    stats: null,
  },
  trending: { media: [] },
  popular: { media: [] },
  upcoming: { media: [] },
  rated: { media: [] },
  top100: { media: [] },
  mangaTrending: { media: [] },
  reviews: { reviews: [] },
  airing: { airingSchedules: [] },
  anime: { media: [], lists: [], hasNextChunk: false },
  manga: { media: [], lists: [], hasNextChunk: false },
  characters: { characters: [] },
  staff: { staff: [] },
  studios: { studios: [] },
  users: { users: [] },
  p0: { pageInfo, airingSchedules: [] },
  p1: { pageInfo, airingSchedules: [] },
  p2: { pageInfo, airingSchedules: [] },
  MediaTagCollection: [],
  ExternalLinkSourceCollection: [],
};

let originCalls = 0;
let operations: string[] = [];
let priorities: Array<string | undefined> = [];
let calls: Array<{ query: string; variables?: Record<string, unknown> | undefined }> = [];
let nextError: Error | null = null;

void mock.module("@/lib/anilist", () => ({
  anilistFetch: async (
    query: string,
    _variables?: unknown,
    _retries?: number,
    priority?: string,
  ) => {
    originCalls += 1;
    operations.push(/query\s+([A-Za-z_][A-Za-z0-9_]*)/.exec(query)?.[1] ?? "anonymous");
    priorities.push(priority);
    calls.push({ query, variables: _variables as Record<string, unknown> | undefined });
    if (nextError) {
      const error = nextError;
      nextError = null;
      throw error;
    }
    return fixture;
  },
}));

const actualSchemas = await import("@/features/anime/lib/anime-schemas");
void mock.module("@/features/anime/lib/anime-schemas", () => ({
  ...actualSchemas,
  parseAniList: (_schema: unknown, data: unknown) => data,
}));

// Import the query modules directly rather than through the `anime-queries`
// barrel: another test file mocks that barrel, and Bun shares module mocks
// across files in one worker.
const home = await import("@/features/anime/queries/home");
const detail = await import("@/features/anime/queries/detail");
const airing = await import("@/features/anime/queries/airing");
const browse = await import("@/features/anime/queries/browse");
const search = await import("@/features/anime/queries/search");
const user = await import("@/features/anime/queries/user");
const community = await import("@/features/anime/queries/community");
const people = await import("@/features/anime/queries/people");

afterAll(() => {
  mock.restore();
});

interface OriginBudget {
  name: string;
  maxOriginCalls: number;
  run: () => Promise<unknown>;
}

const budgets: OriginBudget[] = [
  {
    name: "homepage feed (shared across all sections)",
    maxOriginCalls: 1,
    run: () => home.getHomeFeed(0, { season: "FALL", seasonYear: 2026 }),
  },
  {
    name: "anime detail batch (hero + every section)",
    maxOriginCalls: 1,
    run: () => detail.getAnimePageBatch(21),
  },
  {
    name: "manga detail batch",
    maxOriginCalls: 1,
    run: () => detail.getMangaPageBatch(1),
  },
  {
    name: "airing day (week counts + selected-day schedules)",
    maxOriginCalls: 2,
    run: () => airing.getAiringWeek("2026-12-15", 0, "2026-12-15"),
  },
  {
    name: "browse collection + filter vocabulary",
    maxOriginCalls: 2,
    run: async () => {
      await browse.getBrowseCollection("trending", {}, 1, 25, undefined, "ANIME");
      await browse.getBrowseVocabulary();
    },
  },
  {
    name: "search all types",
    maxOriginCalls: 1,
    run: () => search.getGlobalSearch("luffy"),
  },
  {
    name: "search typed media",
    maxOriginCalls: 1,
    run: () => search.getAdvancedSearch({ query: "luffy", type: "anime", page: 1 }),
  },
  {
    name: "search typed characters",
    maxOriginCalls: 1,
    run: () => search.getAdvancedSearch({ query: "luffy", type: "characters", page: 1 }),
  },
  {
    name: "search typed users",
    maxOriginCalls: 1,
    run: () => search.getAdvancedSearch({ query: "luffy", type: "users", page: 1 }),
  },
  {
    name: "palette type-ahead",
    maxOriginCalls: 1,
    run: () => search.getPaletteSearch("luffy"),
  },
  {
    // Header + statistics + insights + favourites share one cached User
    // request; the paginated status list + custom-list previews share one
    // cached bundle keyed by list params.
    name: "user profile (header bundle + list bundle)",
    maxOriginCalls: 2,
    run: async () => {
      await user.getUserProfile("budget");
      await user.getUserListBundle("budget", "ANIME", "CURRENT", 1);
    },
  },
  {
    name: "user activity tab (id lookup + activity)",
    maxOriginCalls: 2,
    run: async () => {
      await user.getUserId("budget");
      await community.getActivityFeed({ userId: 1, type: "all", page: 1 });
    },
  },
  {
    name: "user favourites tab",
    maxOriginCalls: 1,
    run: () => user.getUserFavouritesPage("budget", 1),
  },
];

describe("cold-render origin budgets", () => {
  for (const budget of budgets) {
    test(`${budget.name} ≤ ${budget.maxOriginCalls} origin call(s)`, async () => {
      originCalls = 0;
      operations = [];
      await budget.run();
      expect(originCalls).toBeGreaterThan(0);
      expect(originCalls).toBeLessThanOrEqual(budget.maxOriginCalls);
      // None of these cold paths should repeat the same operation with
      // different arguments (the tell-tale sign of an N+1 loop).
      expect(new Set(operations).size).toBe(operations.length);
    });
  }

  test("homepage bucket aligns with the hourly home profile", () => {
    const hourStart = Date.UTC(2026, 0, 1, 0, 0, 0);
    expect(home.getHomeBucket(hourStart)).toBe(hourStart / 1000);
    expect(home.getHomeBucket(hourStart + 3_599_999)).toBe(hourStart / 1000);
    expect(home.getHomeBucket(hourStart + 3_600_000)).toBe(hourStart / 1000 + 3600);
  });

  test("typed search reads use the low-priority queue", async () => {
    priorities = [];
    await search.getGlobalSearch("luffy");
    await search.getAdvancedSearch({ query: "luffy", type: "anime", page: 1 });
    await search.getAdvancedSearch({ query: "luffy", type: "characters", page: 1 });
    await browse.getBrowseCollection("trending", { search: "luffy" }, 1, 25, undefined, "ANIME");

    expect(priorities.length).toBeGreaterThan(0);
    expect(priorities.every((priority) => priority === "low")).toBe(true);
  });

  test("airing week reads counts for the rail and full media for one selected day", async () => {
    calls = [];
    await airing.getAiringWeek("2026-12-15", 0, "2026-12-15");

    const scheduleCalls = calls.filter((call) => call.query.includes("airingSchedules"));
    const mediaCalls = scheduleCalls.filter((call) => call.query.includes("query AiringDay"));
    const countCalls = scheduleCalls.filter((call) => call.query.includes("AiringWeekCounts"));

    expect(countCalls.length).toBeGreaterThan(0);
    expect(mediaCalls).toHaveLength(1);
    const span = (call: { variables?: Record<string, unknown> | undefined }): number =>
      Number(call.variables?.["end"]) - Number(call.variables?.["start"]);
    expect(span(mediaCalls[0] ?? {})).toBe(86_400);
    for (const call of countCalls) expect(span(call)).toBe(9 * 86_400);
  });

  test("browse queries forward sort and omit isAdult only when including mature titles", async () => {
    calls = [];
    await browse.getBrowseCollection(
      "trending",
      { sort: "SCORE_DESC", isAdult: true },
      1,
      25,
      undefined,
      "ANIME",
    );
    const inclusive = calls.find((call) => call.query.includes("query BrowseCollection"));
    expect(inclusive?.variables?.["sort"]).toEqual(["SCORE_DESC"]);
    expect(inclusive?.variables?.["isAdult"]).toBeUndefined();

    calls = [];
    await browse.getBrowseCollection("trending", {}, 1, 25, undefined, "ANIME");
    const filtered = calls.find((call) => call.query.includes("query BrowseCollection"));
    expect(filtered?.variables?.["isAdult"]).toBe(false);
  });

  test("user queries lowercase names before they reach cache tags and AniList", async () => {
    calls = [];
    await user.getUserProfile("MixedCase");
    const call = calls.find((entry) => entry.query.includes("query UserProfile"));
    expect(call?.variables?.["name"]).toBe("mixedcase");
  });

  test("query wrappers normalize equivalent arguments before the cache boundary", async () => {
    const lastVariables = () => calls.at(-1)?.variables;

    calls = [];
    await people.getStudioProfile(1);
    const defaultStudio = lastVariables();
    calls = [];
    await people.getStudioProfile(1, { sort: "popular", page: 1, all: false });
    expect(lastVariables()).toEqual(defaultStudio);

    calls = [];
    await search.getGlobalSearch("  luffy  ");
    expect(lastVariables()).toEqual({ search: "luffy" });
    calls = [];
    await search.getGlobalSearch("  Luffy  ");
    expect(lastVariables()).toEqual({ search: "luffy" });

    calls = [];
    await community.getThread(5);
    const defaultThread = lastVariables();
    calls = [];
    await community.getThread(5, 1);
    expect(lastVariables()).toEqual(defaultThread);

    calls = [];
    await community.getMediaReviews(5, "ANIME");
    const defaultReviews = lastVariables();
    calls = [];
    await community.getMediaReviews(5, "ANIME", "rating", 1);
    expect(lastVariables()).toEqual(defaultReviews);

    calls = [];
    await browse.getBrowseCollection(
      "trending",
      { genre: ["Action", "Comedy"], sort: "SCORE_DESC" },
      1,
      25,
      undefined,
      "ANIME",
    );
    const firstBrowse = lastVariables();
    calls = [];
    await browse.getBrowseCollection(
      "trending",
      { sort: "SCORE_DESC", genre: ["Comedy", "Action"] },
      1,
      25,
      undefined,
      "ANIME",
    );
    expect(lastVariables()).toEqual(firstBrowse);
  });

  test("cache keys ignore filters that do not affect the selected browse query", async () => {
    const lastTag = () => cacheTags.at(-1);

    cacheTags = [];
    await browse.getBrowseCollection(
      "trending",
      { characterId: 7, genre: ["Action"], status: ["RELEASING"] },
      1,
      25,
      undefined,
      "ANIME",
    );
    const characterTag = lastTag();
    cacheTags = [];
    await browse.getBrowseCollection("trending", { characterId: 7 }, 1, 25, undefined, "ANIME");
    expect(lastTag()).toBe(characterTag);
    expect(characterTag).not.toBeUndefined();

    cacheTags = [];
    await browse.getBrowseCollection(
      "newest",
      { season: "WINTER", format: ["TV"] },
      1,
      25,
      undefined,
      "MANGA",
    );
    const mangaTag = lastTag();
    cacheTags = [];
    await browse.getBrowseCollection(
      "newest",
      { season: "FALL", format: ["TV", "OVA"] },
      1,
      25,
      undefined,
      "MANGA",
    );
    expect(lastTag()).toBe(mangaTag);

    cacheTags = [];
    await browse.getBrowseCollection("trending", { tagRank: 50 }, 1, 25, undefined, "ANIME");
    const untaggedRank = lastTag();
    cacheTags = [];
    await browse.getBrowseCollection("trending", {}, 1, 25, undefined, "ANIME");
    expect(lastTag()).toBe(untaggedRank);

    cacheTags = [];
    await browse.getBrowseCollection("trending", { search: "Naruto" }, 1, 25, undefined, "ANIME");
    const upperSearchTag = lastTag();
    cacheTags = [];
    await browse.getBrowseCollection("trending", { search: "naruto" }, 1, 25, undefined, "ANIME");
    expect(lastTag()).toBe(upperSearchTag);
  });

  test("user list bundle normalizes status and sort before its cache boundary", async () => {
    calls = [];
    await user.getUserListBundle("budget", "ANIME", "CURRENT", 1);
    const defaultVariables = calls.at(-1)?.variables;
    calls = [];
    await user.getUserListBundle(
      "budget",
      "ANIME",
      "NOT_A_STATUS" as never,
      1,
      25,
      "NOT_A_SORT" as never,
    );
    expect(calls.at(-1)?.variables).toEqual(defaultVariables);
  });

  test("missing entities become null instead of throwing a source error", async () => {
    const notFound = () => new AniListError("Not Found", "network", undefined, 404);
    nextError = notFound();
    expect(await people.getStaffProfile(999_999)).toBeNull();
    nextError = notFound();
    expect(await people.getCharacterProfile(999_999)).toBeNull();
    nextError = notFound();
    expect(await people.getStudioProfile(999_999)).toBeNull();
    nextError = notFound();
    expect(await community.getThread(999_999)).toBeNull();
    nextError = notFound();
    expect(await detail.getMediaCast(999_999, "ANIME")).toMatchObject({
      media: null,
      edges: [],
      pageInfo: { total: 0, hasNextPage: false },
    });
    nextError = notFound();
    expect(await community.getMediaReviews(999_999, "ANIME")).toMatchObject({
      media: null,
      items: [],
    });
    nextError = notFound();
    expect(await detail.getMediaEpisodes(999_999)).toBeNull();
  });
});
