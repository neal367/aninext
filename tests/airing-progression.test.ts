import { describe, expect, test } from "bun:test";

import { downsampleProgression } from "@/features/anime/lib/airing-progression";
import { formatHeight } from "@/features/anime/lib/entity-format";

describe("downsampleProgression", () => {
  test("keeps short series untouched", () => {
    const points = [
      { episode: 1, score: 80 },
      { episode: 2, score: 81 },
    ];
    expect(downsampleProgression(points)).toEqual(points);
  });

  test("thins long series evenly, keeping first and last", () => {
    const points = Array.from({ length: 1000 }, (_, i) => ({ episode: i + 1, score: 80 }));
    const sampled = downsampleProgression(points, 120);
    expect(sampled).toHaveLength(120);
    expect(sampled[0]?.episode).toBe(1);
    expect(sampled.at(-1)?.episode).toBe(1000);
  });

  test("returns a copy, not the input array", () => {
    const points = [{ episode: 1, score: 80 }];
    expect(downsampleProgression(points)).not.toBe(points);
  });
});

describe("formatHeight", () => {
  test("prefers the stated height, then the range", () => {
    expect(formatHeight({ initial: { metric: 172.4 } })).toBe("172 cm");
    expect(formatHeight({ min: { metric: 170 }, max: { metric: 175 } })).toBe("170 cm–175 cm");
    expect(formatHeight({ min: { metric: 170 } })).toBe("170 cm");
    expect(formatHeight({ initial: { imperial: "5' 8\"" } })).toBe("5' 8\"");
    expect(formatHeight(undefined)).toBeUndefined();
    expect(formatHeight({})).toBeUndefined();
  });
});
