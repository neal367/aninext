import { afterEach, beforeEach, describe, expect, jest, mock, test } from "bun:test";

void mock.module("server-only", () => ({}));

const { noteQuotaHeaders, operationCost, seedOperationCost, learnOperationCost } =
  await import("@/lib/anilist-quota");
const { getAniListState } = await import("@/lib/anilist-runtime");

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  delete (globalThis as typeof globalThis & { __aniNextAniListState?: unknown })
    .__aniNextAniListState;
});

afterEach(() => {
  jest.useRealTimers();
});

describe("noteQuotaHeaders", () => {
  test("keeps the lowest remaining when an older response arrives out of order in the same reset window", () => {
    const resetSeconds = Math.floor(Date.now() / 1000) + 60;
    const headers = (remaining: string) =>
      new Headers({
        "X-RateLimit-Limit": "30",
        "X-RateLimit-Remaining": remaining,
        "X-RateLimit-Reset": String(resetSeconds),
      });

    noteQuotaHeaders(headers("7"), "op");
    noteQuotaHeaders(headers("9"), "op");

    const state = getAniListState();
    expect(state.quotaRemaining).toBe(7);
    expect(state.lastObservedRemaining).toBe(7);
  });

  test("seeds static costs as a floor and learns heavy multi-alias operations", () => {
    seedOperationCost("HomeFeed", 7);
    expect(operationCost("HomeFeed")).toBe(7);

    // Noisy lower observations cannot reduce the static root-selection floor.
    learnOperationCost("HomeFeed", 2);
    expect(operationCost("HomeFeed")).toBe(7);

    seedOperationCost("SitemapBuckets", 10);
    expect(operationCost("SitemapBuckets")).toBe(10);
    learnOperationCost("SitemapBuckets", 12);
    expect(operationCost("SitemapBuckets")).toBe(11);

    seedOperationCost("GlobalSearch", 6);
    const headers = (remaining: string) =>
      new Headers({
        "X-RateLimit-Limit": "30",
        "X-RateLimit-Remaining": remaining,
      });
    noteQuotaHeaders(headers("29"), "GlobalSearch");
    noteQuotaHeaders(headers("17"), "GlobalSearch");
    // A smeared 12-unit drop moves the smoothed estimate to 9, well above
    // the seeded root-selection estimate but still clamped by MAX.
    expect(operationCost("GlobalSearch")).toBe(9);
  });
});
