import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";

interface RecordedCall {
  query: string;
  variables: Record<string, unknown>;
}

let calls: RecordedCall[] = [];
let firstPageHasNext = true;

const media = { id: 1, title: {}, coverImage: {}, genres: [] };

void mock.module("server-only", () => ({}));
void mock.module("next/cache", () => ({
  cacheTag: () => {},
  cacheLife: () => {},
}));
void mock.module("@/lib/anilist", () => ({
  anilistFetch: async (query: string, variables: Record<string, unknown>) => {
    calls.push({ query, variables });
    if (query.includes("query AiringDayBatch")) {
      return {
        p0: {
          pageInfo: { hasNextPage: true },
          airingSchedules: [{ episode: 2, airingAt: 200, media }],
        },
        p1: {
          pageInfo: { hasNextPage: false },
          airingSchedules: [{ episode: 3, airingAt: 300, media }],
        },
        p2: { pageInfo: { hasNextPage: false }, airingSchedules: [] },
      };
    }
    return {
      Page: {
        pageInfo: { hasNextPage: firstPageHasNext },
        airingSchedules: [{ episode: 1, airingAt: 100, media }],
      },
    };
  },
}));

const { getAiringDayItems } = await import("@/features/anime/queries/airing");

beforeEach(() => {
  calls = [];
  firstPageHasNext = true;
});

afterAll(() => {
  mock.restore();
});

describe("getAiringDayItems paging", () => {
  test("batches remaining pages on busy days into three-page requests", async () => {
    const day = await getAiringDayItems(0, 86_400);
    expect(calls.map((call) => call.query.match(/query (\w+)/)?.[1])).toEqual([
      "AiringDay",
      "AiringDayBatch",
    ]);
    expect(calls[1]?.variables).toEqual({ start: 0, end: 86_400, p0: 2, p1: 3, p2: 4 });
    expect(day.map((item) => item.episode)).toEqual([1, 2, 3]);
  });

  test("keeps a single-page day to one request", async () => {
    firstPageHasNext = false;
    const day = await getAiringDayItems(0, 86_400);
    expect(calls).toHaveLength(1);
    expect(day.map((item) => item.episode)).toEqual([1]);
  });
});
