import { COLLECTIONS, MANGA_COLLECTIONS } from "./collection-config";

import type {
  AnimeCollection,
  BrowseCollection,
  MangaCollection,
  MediaType,
} from "@/features/anime/types/anime";

/**
 * Runtime guard for the Server Action that appends browse pages.
 *
 * The action is a POST endpoint: its arguments are client-controlled and the
 * TypeScript signature is not enforced at runtime. Collection identity and
 * pagination are therefore checked again here, at the boundary where they are
 * consumed, instead of trusting the props that happened to render the page.
 */

export const BROWSE_PAGE_MIN = 1;
// No collection has anywhere near this many pages. The ceiling exists only to
// stop a crafted request from turning `page` into an arbitrary integer.
export const BROWSE_PAGE_MAX = 500;
export const BROWSE_PAGE_SIZE_MIN = 1;
// AniList's Page input caps perPage at 50.
export const BROWSE_PAGE_SIZE_MAX = 50;
export const BROWSE_DEFAULT_PAGE_SIZE = 25;

function toInteger(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.trunc(value) : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function isAnimeCollection(value: unknown): value is AnimeCollection {
  return typeof value === "string" && Object.hasOwn(COLLECTIONS, value);
}

export function isMangaCollection(value: unknown): value is MangaCollection {
  return typeof value === "string" && Object.hasOwn(MANGA_COLLECTIONS, value);
}

export function clampBrowsePage(value: unknown): number {
  return clamp(toInteger(value, BROWSE_PAGE_MIN), BROWSE_PAGE_MIN, BROWSE_PAGE_MAX);
}

export function clampBrowsePageSize(value: unknown): number {
  return clamp(
    toInteger(value, BROWSE_DEFAULT_PAGE_SIZE),
    BROWSE_PAGE_SIZE_MIN,
    BROWSE_PAGE_SIZE_MAX,
  );
}

export function resolveBrowseRequest(
  collection: unknown,
  page: unknown,
  perPage: unknown,
  mediaType: MediaType = "ANIME",
): { collection: BrowseCollection; page: number; perPage: number; mediaType: MediaType } | null {
  const type: MediaType = mediaType === "MANGA" ? "MANGA" : "ANIME";
  if (type === "MANGA") {
    if (!isMangaCollection(collection)) return null;
  } else if (!isAnimeCollection(collection)) {
    return null;
  }
  return {
    collection,
    page: clampBrowsePage(page),
    perPage: clampBrowsePageSize(perPage),
    mediaType: type,
  };
}
