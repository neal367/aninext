import { describe, expect, test } from "bun:test";

import {
  browseResponseSchema,
  mediaSchema,
  parseAniList,
} from "@/features/anime/lib/anime-schemas";
import { AniListError } from "@/lib/anilist-errors";

const media = {
  id: 21,
  title: { romaji: "ONE PIECE", english: "ONE PIECE" },
  coverImage: { large: "https://s4.anilist.co/cover.jpg" },
  genres: ["Action", "Adventure"],
  format: "TV",
  status: "RELEASING",
  season: "FALL",
};

describe("AniList schemas", () => {
  test("normalizes nullable GraphQL fields into the domain shape", () => {
    const parsed = parseAniList(mediaSchema, {
      ...media,
      title: null,
      coverImage: null,
      genres: null,
      format: "UNKNOWN_FORMAT",
      status: null,
      season: null,
      studios: null,
    });

    expect(parsed.title).toEqual({});
    expect(parsed.coverImage).toEqual({});
    expect(parsed.genres).toEqual([]);
    expect(parsed.format).toBeUndefined();
    expect(parsed.status).toBeUndefined();
    expect(parsed.season).toBeUndefined();
    expect(parsed.studios).toBeUndefined();
  });

  test("parses a browse page with page info", () => {
    const parsed = parseAniList(browseResponseSchema, {
      Page: {
        pageInfo: { total: 1, hasNextPage: false },
        media: [media, null],
      },
    });

    expect(parsed.Page.pageInfo).toEqual({ total: 1, hasNextPage: false });
    expect(parsed.Page.media).toHaveLength(2);
    expect(parsed.Page.media[0]?.title.romaji).toBe("ONE PIECE");
    expect(parsed.Page.media[1]).toBeNull();
  });

  test("rejects a malformed boundary payload as a typed source error", () => {
    expect(() => parseAniList(browseResponseSchema, {})).toThrow(AniListError);
  });
});
