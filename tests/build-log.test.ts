import { describe, expect, test } from "bun:test";

import { findBuildLogProblems, stripExpectedAnilistFailures } from "@/lib/build-log";

const transientBlock = [
  "⨯ Error [AniListError]: AniList request timed out",
  "    at anilistFetch (features/anime/queries/shared.ts:42:10)",
  "  kind: 'network',",
  "  digest: '1682936304'",
  "}",
].join("\n");

describe("build log gate", () => {
  test("ignores a transient AniList timeout block", () => {
    const log = `Creating an optimized production build ...\n${transientBlock}\nBuild completed`;

    expect(findBuildLogProblems(log)).toEqual([]);
    expect(stripExpectedAnilistFailures(log)).not.toContain("digest:");
  });

  test("still ignores a known transient message when kind is not printed", () => {
    const log = [
      "⨯ Error [AniListError]: AniList request timed out",
      "    at anilistFetch",
      "  digest: '1682936304'",
    ].join("\n");

    expect(findBuildLogProblems(log)).toEqual([]);
  });

  test("keeps a GraphQL AniList error fatal", () => {
    const log = [
      '⨯ Error [AniListError]: Field "bogus" does not exist on type "Media"',
      "  kind: 'graphql',",
      "  digest: '1658117094'",
    ].join("\n");

    expect(findBuildLogProblems(log)).toEqual(["Next.js error digest"]);
  });

  test("still fails on unrelated digests and errors after an ignored block", () => {
    const log = [
      transientBlock,
      "",
      "⨯ Error [CacheComponentsError]: Route / used dynamic data",
      "  digest: '999999999'",
      "Error: boom",
    ].join("\n");

    expect(findBuildLogProblems(log)).toEqual(["Next.js error digest", "build error"]);
  });

  test("keeps the existing client-hook and compilation signatures", () => {
    expect(findBuildLogProblems("blocking-prerender-client-hook at app/page.tsx")).toEqual([
      "client URL hook outside Suspense",
    ]);
    expect(findBuildLogProblems("Failed to compile")).toEqual(["failed compilation"]);
  });

  test("preserves line numbers when blanking an ignored block", () => {
    const log = `top\n${transientBlock}\nbottom`;

    expect(stripExpectedAnilistFailures(log).split("\n")).toHaveLength(log.split("\n").length);
  });
});
