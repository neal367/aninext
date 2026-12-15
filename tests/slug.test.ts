import { describe, expect, test } from "bun:test";

import { entityNameSlug, mediaTitleSlug, slugify } from "@/lib/slug";

describe("slug helpers", () => {
  test("lowercases, folds accents, and collapses punctuation to single hyphens", () => {
    expect(slugify("Attack on Titan")).toBe("attack-on-titan");
    expect(slugify("Re:ZERO - Starting Life in Another World")).toBe(
      "re-zero-starting-life-in-another-world",
    );
    expect(slugify("Éclair — Café")).toBe("eclair-cafe");
    expect(slugify("  --Hello!! World--  ")).toBe("hello-world");
    expect(slugify("進撃の巨人")).toBe("");
  });

  test("caps long slugs without leaving a trailing hyphen", () => {
    const slug = slugify("word ".repeat(40));
    expect(slug.length).toBeLessThanOrEqual(80);
    expect(slug.endsWith("-")).toBe(false);
  });

  test("media title slugs fall back and avoid reserved subpage segments", () => {
    expect(mediaTitleSlug("One Piece")).toBe("one-piece");
    expect(mediaTitleSlug("進撃の巨人")).toBe("title");
    expect(mediaTitleSlug("Cast")).toBe("cast-title");
    expect(mediaTitleSlug("Reviews")).toBe("reviews-title");
  });

  test("profile slugs fall back for empty names", () => {
    expect(entityNameSlug("Monkey D. Luffy")).toBe("monkey-d-luffy");
    expect(entityNameSlug("")).toBe("profile");
  });
});
