import { describe, expect, test } from "bun:test";

import {
  emptyOriginStats,
  hasOriginActivity,
  recordOriginEvent,
  recordOriginLatency,
  summarizeOriginStats,
} from "@/lib/anilist-metrics";

describe("AniList origin metrics", () => {
  test("new windows have no activity", () => {
    const stats = emptyOriginStats();
    expect(hasOriginActivity(stats)).toBe(false);
    expect(summarizeOriginStats(stats)).toMatchObject({
      requests: 0,
      avgLatencyMs: 0,
      maxLatencyMs: 0,
      operations: {},
    });
  });

  test("aggregates totals and per-operation latency, dedup, retries, and failures", () => {
    const stats = emptyOriginStats();
    recordOriginEvent(stats, "request", "MediaHeader");
    recordOriginLatency(stats, "MediaHeader", 120.4);
    recordOriginEvent(stats, "retry", "MediaHeader");
    recordOriginEvent(stats, "request", "MediaHeader");
    recordOriginLatency(stats, "MediaHeader", 240);
    recordOriginEvent(stats, "retry429", "MediaHeader");
    recordOriginEvent(stats, "dedupHit", "MediaHeader");
    recordOriginEvent(stats, "staleHit", "MediaHeader");
    recordOriginEvent(stats, "timeout", "MediaHeader");
    recordOriginEvent(stats, "failure", "BrowseMedia");
    recordOriginEvent(stats, "request", "BrowseMedia");
    recordOriginLatency(stats, "BrowseMedia", 50);
    recordOriginEvent(stats, "rateLimited", "BrowseMedia");
    recordOriginEvent(stats, "quotaBlocked", "BrowseMedia");
    recordOriginEvent(stats, "quotaDeferred", "MediaHeader");
    recordOriginEvent(stats, "priorityBlocked", "PaletteSearch");
    recordOriginEvent(stats, "queueFull", "BrowseMedia");
    recordOriginEvent(stats, "circuitOpen", "BrowseMedia");

    expect(hasOriginActivity(stats)).toBe(true);
    expect(summarizeOriginStats(stats)).toEqual({
      requests: 3,
      retries: 1,
      retries429: 1,
      dedupHits: 1,
      staleHits: 1,
      rateLimited: 1,
      quotaBlocked: 1,
      quotaDeferred: 1,
      priorityBlocked: 1,
      queueFull: 1,
      failures: 1,
      timeouts: 1,
      circuitOpens: 1,
      avgLatencyMs: 137,
      maxLatencyMs: 240,
      operations: {
        MediaHeader: {
          requests: 2,
          dedupHits: 1,
          staleHits: 1,
          retries: 1,
          retries429: 1,
          quotaBlocked: 0,
          quotaDeferred: 1,
          priorityBlocked: 0,
          failures: 0,
          timeouts: 1,
          avgLatencyMs: 180,
          maxLatencyMs: 240,
        },
        BrowseMedia: {
          requests: 1,
          dedupHits: 0,
          staleHits: 0,
          retries: 0,
          retries429: 0,
          quotaBlocked: 1,
          quotaDeferred: 0,
          priorityBlocked: 0,
          failures: 1,
          timeouts: 0,
          avgLatencyMs: 50,
          maxLatencyMs: 50,
        },
        PaletteSearch: {
          requests: 0,
          dedupHits: 0,
          staleHits: 0,
          retries: 0,
          retries429: 0,
          quotaBlocked: 0,
          quotaDeferred: 0,
          priorityBlocked: 1,
          failures: 0,
          timeouts: 0,
          avgLatencyMs: 0,
          maxLatencyMs: 0,
        },
      },
    });
  });

  test("keeps latency accounting sane when a request finishes in a later window", () => {
    const stats = emptyOriginStats();
    recordOriginLatency(stats, "MediaHeader", 85);
    recordOriginLatency(stats, "MediaHeader", -10);

    const summary = summarizeOriginStats(stats);
    expect(summary.avgLatencyMs).toBe(43);
    expect(summary.maxLatencyMs).toBe(85);
    expect(summary.operations["MediaHeader"]?.maxLatencyMs).toBe(85);
  });
});
