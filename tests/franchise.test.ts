import { describe, expect, test } from "bun:test";

import { buildFranchiseEntries, compareFranchiseNodes } from "@/features/anime/lib/franchise";

import type { Media, RelationEdge } from "@/features/anime/types/anime";

const media: Media = {
  id: 1,
  title: { english: "Attack on Titan" },
  coverImage: {},
  genres: [],
  format: "TV",
  seasonYear: 2013,
  startDate: { year: 2013, month: 4, day: 7 },
};

const relations: RelationEdge[] = [
  {
    relationType: "SEQUEL",
    node: {
      id: 2,
      type: "ANIME",
      title: { english: "Season 2" },
      coverImage: {},
      format: "TV",
      startDate: { year: 2017 },
    },
  },
  {
    relationType: "PREQUEL",
    node: {
      id: 3,
      type: "ANIME",
      title: { english: "Prequel" },
      coverImage: {},
      format: "TV",
      startDate: { year: 2011 },
    },
  },
  {
    relationType: "SOURCE",
    node: {
      id: 4,
      type: "MANGA",
      title: { english: "Manga" },
      coverImage: {},
    },
  },
  {
    relationType: "SEQUEL",
    node: {
      id: 2,
      type: "ANIME",
      title: { english: "Season 2 duplicate" },
      coverImage: {},
      startDate: { year: 2017 },
    },
  },
];

describe("buildFranchiseEntries", () => {
  test("sorts chronologically, skips manga, and dedupes by id", () => {
    const entries = buildFranchiseEntries(media, relations);

    expect(entries.map((entry) => entry.node.id)).toEqual([3, 1, 2]);
    expect(entries.find((entry) => entry.current)?.node.id).toBe(1);
    expect(entries.find((entry) => entry.current)?.depth).toBe(0);
    expect(entries.find((entry) => entry.node.id === 2)?.relation).toBe("SEQUEL");
    expect(entries.find((entry) => entry.node.id === 2)?.depth).toBe(1);
  });

  test("compareFranchiseNodes orders by release date with undated last", () => {
    const dated = { id: 1, title: {}, coverImage: {}, startDate: { year: 2020 } };
    const undated = { id: 2, title: {}, coverImage: {} };
    expect(compareFranchiseNodes(dated, undated)).toBeLessThan(0);
    expect(compareFranchiseNodes(undated, dated)).toBeGreaterThan(0);
    expect(compareFranchiseNodes(dated, dated)).toBe(0);
  });

  test("keeps an undated entry last", () => {
    const entries = buildFranchiseEntries(
      { ...media, startDate: undefined, seasonYear: undefined },
      [],
    );
    expect(entries).toHaveLength(1);
    expect(entries[0]?.current).toBe(true);
  });

  test("lets the current title win a self-referencing relation", () => {
    const entries = buildFranchiseEntries(media, [
      {
        relationType: "ALTERNATIVE",
        node: {
          id: 1,
          type: "ANIME",
          title: { english: "Attack on Titan (self)" },
          coverImage: {},
          startDate: { year: 2013, month: 4, day: 7 },
        },
      },
    ]);

    expect(entries).toHaveLength(1);
    expect(entries[0]?.current).toBe(true);
    expect(entries[0]?.relation).toBe("This title");
  });

  test("keeps only the same media type in a manga franchise", () => {
    const entries = buildFranchiseEntries(
      { ...media, type: "MANGA", format: "MANGA", startDate: { year: 1997, month: 7, day: 22 } },
      [
        {
          relationType: "ADAPTATION",
          node: {
            id: 5,
            type: "ANIME",
            title: { english: "Anime adaptation" },
            coverImage: {},
            startDate: { year: 1999 },
          },
        },
        {
          relationType: "SEQUEL",
          node: {
            id: 6,
            type: "MANGA",
            title: { english: "Manga sequel" },
            coverImage: {},
            format: "MANGA",
            startDate: { year: 2010 },
          },
        },
      ],
      "MANGA",
    );

    expect(entries.map((entry) => entry.node.id)).toEqual([1, 6]);
  });

  test("includes both anime and manga in the mixed franchise view", () => {
    const entries = buildFranchiseEntries(
      { ...media, type: "MANGA", startDate: { year: 1997 } },
      [
        {
          relationType: "ADAPTATION",
          node: {
            id: 5,
            type: "ANIME",
            title: { english: "Anime adaptation" },
            coverImage: {},
            startDate: { year: 1999 },
          },
        },
        {
          relationType: "SEQUEL",
          node: {
            id: 6,
            type: "MANGA",
            title: { english: "Manga sequel" },
            coverImage: {},
            startDate: { year: 2010 },
          },
        },
      ],
      "MANGA",
      true,
    );

    expect(entries.map((entry) => entry.node.id)).toEqual([1, 5, 6]);
  });
});
