import { describe, expect, test } from "bun:test";

import {
  cleanReviewMarkdown,
  formatReviewDate,
  helpfulPercent,
  prepareThreadMarkdown,
} from "@/features/anime/lib/review-format";

import type { Review } from "@/features/anime/types/anime";

const review: Review = {
  id: 1,
  rating: 10,
  ratingAmount: 20,
  user: { name: "Reviewer" },
};

describe("formatReviewDate", () => {
  test("formats a Unix timestamp in UTC", () => {
    expect(formatReviewDate(1_700_000_000)).toBe("Nov 14, 2023");
    expect(formatReviewDate(undefined)).toBeUndefined();
  });
});

describe("helpfulPercent", () => {
  test("rounds the helpful ratio", () => {
    expect(helpfulPercent(review)).toBe(50);
    expect(helpfulPercent({ ...review, ratingAmount: 0 })).toBeUndefined();
    expect(helpfulPercent({ ...review, rating: undefined })).toBeUndefined();
  });
});

describe("prepareThreadMarkdown", () => {
  test("converts AniList img() embeds and strips raw HTML", () => {
    expect(prepareThreadMarkdown("img(https://example.com/a.png)\n<center>Hi</center>")).toBe(
      "![](https://example.com/a.png)\nHi",
    );
    expect(prepareThreadMarkdown("no embeds")).toBe("no embeds");
  });
});

describe("cleanReviewMarkdown", () => {
  test("normalizes raw HTML and empty-link decorations", () => {
    expect(cleanReviewMarkdown("<br>Hello [link]() ~~~spoiler~~~")).toBe("Hello link ~~spoiler~~");
    expect(cleanReviewMarkdown("A<br>B")).toBe("A\n\nB");
  });
});
