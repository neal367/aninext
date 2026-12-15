import { describe, expect, test } from "bun:test";

import { formatMetric } from "@/lib/metrics";

describe("formatMetric", () => {
  test("emits one JSON line with the event name first", () => {
    const parsed = JSON.parse(
      formatMetric("anilist.origin.summary", {
        requests: 10,
        dedupHits: 3,
        circuitOpens: 0,
        operation: "MediaHeader",
      }),
    ) as Record<string, unknown>;

    expect(parsed).toEqual({
      event: "anilist.origin.summary",
      requests: 10,
      dedupHits: 3,
      circuitOpens: 0,
      operation: "MediaHeader",
    });
  });
});
