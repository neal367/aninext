import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";

interface RecordedCall {
  query: string;
  variables: Record<string, unknown>;
}

let calls: RecordedCall[] = [];
let totalPages = 1;

const media = { id: 1, title: {}, coverImage: {}, genres: [] };

function pageData(page: unknown) {
  const pageNumber = Number(page);
  return {
    pageInfo: { hasNextPage: pageNumber < totalPages },
    airingSchedules:
      pageNumber <= totalPages ? [{ episode: pageNumber, airingAt: pageNumber * 100, media }] : [],
  };
}

void mock.module("server-only", () => ({}));
void mock.module("next/cache", () => ({
  cacheTag: () => {},
  cacheLife: () => {},
}));
void mock.module("@/lib/anilist", () => ({
  anilistFetch: async (query: string, variables: Record<string, unknown>) => {
    calls.push({ query, variables });
    if (query.includes("query AiringDayPairBatch")) {
      return { p0: pageData(variables["p0"]), p1: pageData(variables["p1"]) };
    }
    if (query.includes("query AiringDayBatch")) {
      return {
        p0: pageData(variables["p0"]),
        p1: pageData(variables["p1"]),
        p2: pageData(variables["p2"]),
      };
    }
    return { Page: pageData(variables["page"]) };
  },
}));

const { getAiringDayItems } = await import("@/features/anime/queries/airing");

beforeEach(() => {
  calls = [];
  totalPages = 1;
});

afterAll(() => {
  mock.restore();
});

describe("getAiringDayItems paging", () => {
  test("batches remaining pages on busy days into three-page requests", async () => {
    totalPages = 3;
    const day = await getAiringDayItems(0, 86_400);
    expect(calls.map((call) => call.query.match(/query (\w+)/)?.[1])).toEqual([
      "AiringDay",
      "AiringDayBatch",
    ]);
    expect(calls[1]?.variables).toEqual({ start: 0, end: 86_400, p0: 2, p1: 3, p2: 4 });
    expect(day.map((item) => item.episode)).toEqual([1, 2, 3]);
  });

  test("uses a two-page tail batch for the day-cap remainder", async () => {
    totalPages = 6;
    const day = await getAiringDayItems(0, 86_400);
    expect(calls.map((call) => call.query.match(/query (\w+)/)?.[1])).toEqual([
      "AiringDay",
      "AiringDayBatch",
      "AiringDayPairBatch",
    ]);
    expect(calls[2]?.variables).toEqual({ start: 0, end: 86_400, p0: 5, p1: 6 });
    expect(day.map((item) => item.episode)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  test("keeps a single-page day to one request", async () => {
    totalPages = 1;
    const day = await getAiringDayItems(0, 86_400);
    expect(calls).toHaveLength(1);
    expect(day.map((item) => item.episode)).toEqual([1]);
  });
});
