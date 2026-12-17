/**
 * Public collection ids shared by the static collection routes, redirects, validation and
 * client chrome. Kept framework-free in `lib/` so every layer can read the
 * same vocabulary instead of maintaining parallel regexes.
 */
export const ANIME_COLLECTION_IDS = [
  "trending",
  "popular",
  "top100",
  "upcoming",
  "alltimepopular",
  "seasonal",
] as const;

export const MANGA_COLLECTION_IDS = [
  "trending",
  "popular",
  "top100",
  "upcoming",
  "newest",
] as const;

export type AnimeCollectionId = (typeof ANIME_COLLECTION_IDS)[number];
export type MangaCollectionId = (typeof MANGA_COLLECTION_IDS)[number];

export function collectionIdPattern(mediaType: "ANIME" | "MANGA" = "ANIME"): string {
  return (mediaType === "MANGA" ? MANGA_COLLECTION_IDS : ANIME_COLLECTION_IDS).join("|");
}

const BROWSE_COLLECTION_RE = new RegExp(
  `^/(?:anime/(?:${collectionIdPattern("ANIME")})|manga/(?:${collectionIdPattern("MANGA")}))/?$`,
);

/** Whether a browser pathname is a collection grid (not a detail page). */
export function isBrowseCollectionPath(pathname: string): boolean {
  return BROWSE_COLLECTION_RE.test(pathname);
}
