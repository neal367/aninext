import { MEDIA_SUBPAGE_SEGMENTS } from "@/lib/slug";

import type { MediaMetadataSuffix } from "../anime-metadata";
import type { MediaReviewSort, MediaType } from "../types/anime";

export const MEDIA_SUBPAGES = MEDIA_SUBPAGE_SEGMENTS;

export type MediaSubpage = (typeof MEDIA_SUBPAGES)[number];

/** Episodes are anime-only; the manga route rejects that section. */
export function parseMediaSubpage(value: string, mediaType: MediaType): MediaSubpage | null {
  if (value === "episodes" && mediaType !== "ANIME") return null;
  return (MEDIA_SUBPAGES as readonly string[]).includes(value) ? (value as MediaSubpage) : null;
}

/** Whether the segment is reserved by any media subpage (even one invalid for this type). */
export function isReservedMediaSubpage(value: string): boolean {
  return (MEDIA_SUBPAGES as readonly string[]).includes(value);
}

/** Parse the per-title review sort param. */
export function parseMediaReviewSort(value: string | string[] | undefined): MediaReviewSort {
  return value === "newest" || value === "score" ? value : "rating";
}

export function mediaSubpageSuffix(
  mediaType: MediaType,
  section: MediaSubpage,
): MediaMetadataSuffix {
  switch (section) {
    case "cast":
      return {
        label: "cast",
        path: "/cast",
        description: (title) =>
          mediaType === "MANGA"
            ? `Characters of ${title}.`
            : `Characters and voice actors of ${title}.`,
      };
    case "episodes":
      return {
        label: "episodes",
        path: "/episodes",
        description: (title) => `Streaming episodes and upcoming airings of ${title}.`,
      };
    case "franchise":
      return {
        label: mediaType === "MANGA" ? "read order" : "watch order",
        path: "/franchise",
        description: (title) => `Chronological franchise order for ${title}.`,
      };
    case "reviews":
      return {
        label: "reviews",
        path: "/reviews",
        description: (title) => `Community reviews of ${title}.`,
      };
  }
}
