import { afterEach, beforeEach, describe, expect, jest, mock, test } from "bun:test";

void mock.module("server-only", () => ({}));

const { noteQuotaHeaders } = await import("@/lib/anilist-quota");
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
});
