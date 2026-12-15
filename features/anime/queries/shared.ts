import { compact } from "../lib/anime-nodes";
import { stripHtml } from "../lib/media-helpers";

import type { Media } from "../types/anime";

/** Header fields needed for back-links, covers, and metadata on media subpages. */
export const MEDIA_SECTION_HEADER_FIELDS = `
  id
  type
  title { romaji english native userPreferred }
  coverImage { extraLarge large medium color }
  bannerImage
  genres
`;

export const MEDIA_SUMMARY_FIELDS = `
  id
  type
  title { romaji english userPreferred }
  coverImage { extraLarge large medium color }
  bannerImage
  averageScore
  popularity
  format
  episodes
  chapters
  volumes
  status
  season
  seasonYear
  startDate { year month day }
  genres
`;

export const MEDIA_CARD_FIELDS = `
  ${MEDIA_SUMMARY_FIELDS}
  description(asHtml: true)
  studios(isMain: true) { nodes { id name } }
`;

// Grid cards clamp the synopsis to three lines (~220 characters), so the full
// multi-KB description only inflates the cache entry and the RSC payload.
const CARD_SYNOPSIS_CHARS = 220;

export function trimCardMedia(media: Media): Media {
  const description = stripHtml(media.description);
  if (!description || description.length <= CARD_SYNOPSIS_CHARS) return media;
  return { ...media, description: `${description.slice(0, CARD_SYNOPSIS_CHARS).trimEnd()}…` };
}

// `Page.media` can carry nulls for entries AniList removed mid-crawl.
export function trimCardList(
  items: ReadonlyArray<Media | null | undefined> | null | undefined,
): Media[] {
  return compact(items).map(trimCardMedia);
}

// Slim fragment for airing schedules: timeline/now/home sections render only
// identity, artwork, progress inputs, and streaming links — never description,
// studios, or scores. Used × up to 300 schedules per week fetch, so every
// dropped field multiplies. Includes duration (MEDIA_CARD_FIELDS lacks it,
// which is why the timeline's "· Xm" span never rendered for airing rows).
export const AIRING_MEDIA_FIELDS = `
  id
  title { romaji english userPreferred }
  coverImage { extraLarge large medium color }
  bannerImage
  format
  episodes
  duration
  genres
`;
