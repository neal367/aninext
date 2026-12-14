import { describe, expect, test } from "bun:test";

import { safeRead } from "@/features/anime/lib/safe-read";
import { AniListError } from "@/lib/anilist-errors";

describe("safeRead", () => {
  test("passes successful reads through", async () => {
    expect(await safeRead(async () => 42)).toEqual({ data: 42 });
  });

  test("converts AniList failures into renderable info", async () => {
    expect(
      await safeRead(async () => {
        throw new AniListError("boom", "rate_limited", 30, 429);
      }),
    ).toEqual({
      error: { kind: "rate_limited", message: "boom", retryAfterSeconds: 30 },
    });
  });

  test("recognises structural copies from another bundle realm", async () => {
    const foreign = Object.assign(new Error("foreign"), {
      name: "AniListError",
      kind: "network",
    });
    expect(
      await safeRead(async () => {
        throw foreign;
      }),
    ).toEqual({
      error: { kind: "network", message: "foreign", retryAfterSeconds: undefined },
    });
  });

  test("unwraps a cause chain from the cache boundary", async () => {
    const wrapped = new Error("cache fetch failed", {
      cause: new AniListError("timed out", "network"),
    });
    expect(
      await safeRead(async () => {
        throw wrapped;
      }),
    ).toMatchObject({ error: { kind: "network", message: "timed out" } });
  });

  test("non-AniList failures still propagate", async () => {
    let thrown: unknown;
    try {
      await safeRead(async () => {
        throw new TypeError("bug");
      });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(TypeError);
    expect((thrown as Error).message).toBe("bug");
  });
});
