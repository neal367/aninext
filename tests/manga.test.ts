import { describe, expect, test } from "bun:test";

import { getPrimaryAuthors, isPrimaryAuthorRole } from "@/features/anime/lib/manga";

import type { StaffEdge } from "@/features/anime/types/anime";

const edge = (id: number, role: string): StaffEdge => ({
  role,
  node: { id, name: { full: `Person ${id}` }, image: { medium: `${id}.jpg` } },
});

describe("manga authors", () => {
  test("recognises primary creator roles only", () => {
    expect(isPrimaryAuthorRole("Story & Art")).toBe(true);
    expect(isPrimaryAuthorRole("Story")).toBe(true);
    expect(isPrimaryAuthorRole("Art")).toBe(true);
    expect(isPrimaryAuthorRole("Touch-up Art & Lettering")).toBe(false);
    expect(isPrimaryAuthorRole("Translation")).toBe(false);
  });

  test("keeps the primary creators and drops support credits", () => {
    const authors = getPrimaryAuthors([
      edge(1, "Story & Art"),
      edge(2, "Touch-up Art & Lettering"),
      edge(3, "Translation"),
    ]);

    expect(authors.map((entry) => entry.node.id)).toEqual([1]);
  });
});
