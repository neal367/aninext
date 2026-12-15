import { describe, expect, test } from "bun:test";

import { emitMetric, formatMetric, type MetricSink } from "@/lib/metrics";

function captureSink() {
  const lines: Record<keyof MetricSink, string[]> = {
    debug: [],
    info: [],
    warn: [],
    error: [],
  };
  const sink: MetricSink = {
    debug: (message) => lines.debug.push(message),
    info: (message) => lines.info.push(message),
    warn: (message) => lines.warn.push(message),
    error: (message) => lines.error.push(message),
  };
  return { lines, sink };
}

describe("formatMetric", () => {
  test("emits one JSON line with the event name first", () => {
    const parsed = JSON.parse(
      formatMetric("anilist.origin.summary", {
        requests: 10,
        dedupHits: 3,
        circuitOpens: 0,
        operations: { MediaHeader: { requests: 4, avgLatencyMs: 120 } },
      }),
    ) as Record<string, unknown>;

    expect(parsed).toEqual({
      event: "anilist.origin.summary",
      requests: 10,
      dedupHits: 3,
      circuitOpens: 0,
      operations: { MediaHeader: { requests: 4, avgLatencyMs: 120 } },
    });
  });
});

describe("emitMetric production routing", () => {
  test("writes info lines to console.info in production", () => {
    const { lines, sink } = captureSink();
    emitMetric("anilist.origin.summary", { requests: 3, dedupHits: 1 }, "info", "production", sink);

    expect(lines.info).toEqual([
      '[metric] {"event":"anilist.origin.summary","requests":3,"dedupHits":1}',
    ]);
    expect(lines.debug).toEqual([]);
    expect(lines.warn).toEqual([]);
    expect(lines.error).toEqual([]);
  });

  test("routes warn and error levels to their console methods", () => {
    const { lines, sink } = captureSink();
    emitMetric(
      "anilist.rate_limited",
      { operation: "BrowseCollection" },
      "warn",
      "production",
      sink,
    );
    emitMetric(
      "anilist.circuit_open",
      { operation: "BrowseCollection" },
      "error",
      "production",
      sink,
    );

    expect(lines.warn).toEqual([
      '[metric] {"event":"anilist.rate_limited","operation":"BrowseCollection"}',
    ]);
    expect(lines.error).toEqual([
      '[metric] {"event":"anilist.circuit_open","operation":"BrowseCollection"}',
    ]);
    expect(lines.info).toEqual([]);
  });

  test("uses console.debug for info in development and stays quiet in tests", () => {
    const dev = captureSink();
    emitMetric("anilist.origin.summary", { requests: 1 }, "info", "development", dev.sink);
    expect(dev.lines.debug).toHaveLength(1);
    expect(dev.lines.info).toEqual([]);

    const test = captureSink();
    emitMetric("anilist.origin.summary", { requests: 1 }, "info", "test", test.sink);
    emitMetric("anilist.circuit_open", { operation: "MediaHeader" }, "error", "test", test.sink);
    expect(test.lines).toEqual({ debug: [], info: [], warn: [], error: [] });
  });
});
