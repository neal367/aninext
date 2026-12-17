import { describe, expect, test } from "bun:test";

import { filterStateFromFilters } from "@/features/anime/lib/filter-constants";
import { buildFilterSections, prepareFilterSections } from "@/features/anime/lib/filter-sections";

const baseState = filterStateFromFilters({});
const genres = ["Action", "Ecchi", "Comedy", "Hentai"];
const providers = [{ id: 5, site: "Crunchyroll" }];

describe("buildFilterSections", () => {
  test("builds anime sections with adult genres hidden by default", () => {
    const { essentials, refine } = buildFilterSections({
      genres,
      providers,
      collection: "trending",
      mediaType: "ANIME",
      filterState: baseState,
    });
    const genre = essentials.find((section) => section.key === "genre");
    expect(genre?.options.map((option) => option.value)).toEqual(["Action", "Comedy"]);
    expect(essentials.map((section) => section.key)).toEqual(["genre", "format", "status"]);
    expect(refine.some((section) => section.key === "season")).toBe(true);
    expect(refine.some((section) => section.key === "provider")).toBe(true);
    const length = refine.find((section) => section.key === "length");
    expect(length?.label).toBe("Length");
  });

  test("shows adult genres when the adult toggle is on", () => {
    const { essentials } = buildFilterSections({
      genres,
      providers,
      collection: "trending",
      mediaType: "ANIME",
      filterState: { ...baseState, isAdult: true },
    });
    const genre = essentials.find((section) => section.key === "genre");
    expect(genre?.options.map((option) => option.value)).toEqual(genres);
  });

  test("manga drops season, uses chapter length and manga formats", () => {
    const { essentials, refine } = buildFilterSections({
      genres,
      providers: [],
      collection: "newest",
      mediaType: "MANGA",
      filterState: baseState,
    });
    expect(refine.some((section) => section.key === "season")).toBe(false);
    expect(refine.some((section) => section.key === "provider")).toBe(false);
    expect(refine.find((section) => section.key === "length")?.label).toBe("Length (chapters)");
    const formats = essentials.find((section) => section.key === "format");
    expect(formats?.options.some((option) => option.value === "MANGA")).toBe(true);
  });

  test("upcoming hides status include/exclude sections", () => {
    const { essentials, refine } = buildFilterSections({
      genres,
      providers,
      collection: "upcoming",
      mediaType: "ANIME",
      filterState: baseState,
    });
    expect(essentials.some((section) => section.key === "status")).toBe(false);
    expect(refine.some((section) => section.key === "statusExclude")).toBe(false);
  });
});

describe("prepareFilterSections", () => {
  test("returns all sections for an empty query", () => {
    const { essentials } = buildFilterSections({
      genres,
      providers,
      collection: "trending",
      mediaType: "ANIME",
      filterState: baseState,
    });
    expect(prepareFilterSections(essentials, "")).toHaveLength(essentials.length);
  });

  test("matches section labels and narrows option lists by option label", () => {
    const { essentials, refine } = buildFilterSections({
      genres,
      providers,
      collection: "trending",
      mediaType: "ANIME",
      filterState: baseState,
    });
    expect(prepareFilterSections(essentials, "genre").map((section) => section.key)).toEqual([
      "genre",
    ]);
    const action = prepareFilterSections(refine, "action");
    expect(action.map((section) => section.key)).toEqual(["source", "genreExclude"]);
    expect(action[0]?.options.map((option) => option.value)).toEqual(["LIVE_ACTION"]);
    expect(action[1]?.options.map((option) => option.value)).toEqual(["Action"]);
    const filtered = prepareFilterSections(essentials, "com");
    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.key).toBe("genre");
    expect(filtered[0]?.options.map((option) => option.value)).toEqual(["Comedy"]);
  });
});
