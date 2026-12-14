import { describe, expect, test } from "bun:test";

import { AniListError } from "@/lib/anilist-errors";
import { sourceErrorInfo } from "@/lib/source-error";

describe("sourceErrorInfo", () => {
  test("classifies a direct AniList error", () => {
    expect(sourceErrorInfo(new AniListError("timed out", "network"))).toMatchObject({
      kind: "network",
      message: "timed out",
    });
  });

  test("unwraps the cause added by a cache boundary", () => {
    const inner = new AniListError("timed out", "network");
    const wrapped = new Error("cached read failed", { cause: inner });
    expect(sourceErrorInfo(wrapped)).toMatchObject({ kind: "network", message: "timed out" });
  });

  test("returns null for unrelated errors and cycles", () => {
    expect(sourceErrorInfo(new Error("boom"))).toBeNull();
    const loop: Error & { cause?: unknown } = new Error("loop");
    loop.cause = loop;
    expect(sourceErrorInfo(loop)).toBeNull();
  });
});
