import { describe, expect, test } from "bun:test";
import { expectTypeOf } from "expect-type";

import { ANIME_CACHE } from "@/features/anime/anime-cache";
import { mediaSchema } from "@/features/anime/lib/anime-schemas";

import type {
  AnimeCollection,
  AnimeFilters,
  Media,
  MediaFormat,
  MediaSeason,
  MediaStatus,
} from "@/features/anime/types/anime";

describe("type contracts", () => {
  test("domain unions stay narrow", () => {
    expectTypeOf<Media["format"]>().toEqualTypeOf<MediaFormat | undefined>();
    expectTypeOf<Media["status"]>().toEqualTypeOf<MediaStatus | undefined>();
    expectTypeOf<Media["season"]>().toEqualTypeOf<MediaSeason | undefined>();
    expectTypeOf<AnimeFilters["format"]>().toEqualTypeOf<MediaFormat[] | undefined>();
    expectTypeOf<AnimeFilters["status"]>().toEqualTypeOf<MediaStatus[] | undefined>();
    expectTypeOf<AnimeFilters["season"]>().toEqualTypeOf<MediaSeason | undefined>();
    expect(true).toBe(true);
  });

  test("the ArkType media schema matches the domain type", () => {
    expectTypeOf<typeof mediaSchema.infer>().toEqualTypeOf<Media>();
    expect(true).toBe(true);
  });

  test("cache tags keep their literal contracts", () => {
    expectTypeOf(ANIME_CACHE.browse("trending")).toEqualTypeOf<`anime:browse:${AnimeCollection}`>();
    expectTypeOf(ANIME_CACHE.detail(21)).toEqualTypeOf<`anime:detail:${number}`>();
    expectTypeOf(
      ANIME_CACHE.airingWeek("2026-12-14", 420),
    ).toEqualTypeOf<`anime:airing:day:week:${string}:${number}`>();
    expect(true).toBe(true);
  });
});
