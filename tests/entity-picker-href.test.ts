import { describe, expect, test } from "bun:test";

import { entityPickerHref } from "@/features/anime/lib/entity-picker-href";

describe("entityPickerHref", () => {
  test("keeps the current query and swaps the catalog selector", () => {
    const href = entityPickerHref(
      "/anime/trending",
      "sort=score&season=fall&year=2026&character=40",
      "studio",
      55,
    );
    const url = new URL(href, "https://example.com");
    expect(url.pathname).toBe("/anime/trending");
    expect(url.searchParams.get("sort")).toBe("score");
    expect(url.searchParams.get("season")).toBe("fall");
    expect(url.searchParams.get("year")).toBe("2026");
    expect(url.searchParams.get("studio")).toBe("55");
    expect(url.searchParams.has("character")).toBe(false);
  });

  test("replaces a previous studio when choosing a character", () => {
    const href = entityPickerHref("/manga/newest", "?studio=55&search=a", "character", 40);
    const url = new URL(href, "https://example.com");
    expect(url.searchParams.get("character")).toBe("40");
    expect(url.searchParams.get("search")).toBe("a");
    expect(url.searchParams.has("studio")).toBe(false);
  });
});
