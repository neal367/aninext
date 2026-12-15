import { entityNameSlug, mediaTitleSlug } from "./slug";

import type { Route } from "next";

interface SlugMediaTitle {
  romaji?: string | undefined;
  english?: string | undefined;
  userPreferred?: string | undefined;
}

interface SlugMedia {
  id: number;
  type?: string | undefined;
  title: SlugMediaTitle;
}

/** Bare collection URL with every filter cleared (empty-state recovery). */
export function collectionHref(
  collection: string,
  mediaType: "ANIME" | "MANGA" = "ANIME",
): Route<string> {
  return (mediaType === "MANGA" ? `/manga/${collection}` : `/anime/${collection}`) as Route<string>;
}

/**
 * Canonical link to an anime detail page.
 *
 * The numeric id is the identity; the trailing slug is cosmetic and rebuilt
 * from the current title on every link/canonical. Bare `/anime/:id` URLs still
 * resolve.
 */
export function animeHref(id: number, title: string): Route<string> {
  return `/anime/${id}/${mediaTitleSlug(title)}` as Route<string>;
}

/** Canonical link to a manga detail page. */
export function mangaHref(id: number, title: string): Route<string> {
  return `/manga/${id}/${mediaTitleSlug(title)}` as Route<string>;
}

/**
 * Type-aware detail link. Manga IDs live in the same AniList namespace as
 * anime IDs, so the route has to follow the media type rather than the shape.
 */
export function mediaHref(media: SlugMedia): Route<string> {
  const title = media.title.english ?? media.title.romaji ?? media.title.userPreferred ?? "Unknown";
  return media.type === "MANGA" ? mangaHref(media.id, title) : animeHref(media.id, title);
}

/** Canonical links for the staff, character and studio profile routes. */
export function staffHref(id: number, name: string): Route<string> {
  return `/staff/${id}/${entityNameSlug(name)}` as Route<string>;
}

export function characterHref(id: number, name: string): Route<string> {
  return `/character/${id}/${entityNameSlug(name)}` as Route<string>;
}

export function studioHref(id: number, name: string): Route<string> {
  return `/studio/${id}/${entityNameSlug(name)}` as Route<string>;
}

/** Canonical link to a tag landing page, or the manga tag filter. */
export function tagHref(name: string, mediaType: "ANIME" | "MANGA" = "ANIME"): Route<string> {
  if (mediaType === "MANGA") {
    return `/manga/trending?tag=${encodeURIComponent(name)}` as Route<string>;
  }
  return `/tag/${encodeURIComponent(name)}` as Route<string>;
}

/** Canonical link to a genre landing page with anime and manga picks. */
export function genreHref(genre: string): Route<string> {
  return `/genre/${encodeURIComponent(genre)}` as Route<string>;
}

/** Canonical link to one full AniList review. */
export function reviewHref(id: number): Route<string> {
  return `/review/${id}` as Route<string>;
}

/** Public AniList profile page. */
export function userHref(name: string): Route<string> {
  return `/user/${encodeURIComponent(name)}` as Route<string>;
}

/** One page of a user's favourites; page one keeps the clean URL. */
export function userFavouritesHref(name: string, page = 1): Route<string> {
  const base = `/user/${encodeURIComponent(name)}/favourites`;
  return page > 1 ? (`${base}?page=${page}` as Route<string>) : (base as Route<string>);
}

/** Paginated review index; page one keeps the clean URL. */
export function reviewsHref(page: number): Route<string> {
  return page <= 1 ? "/reviews" : (`/reviews?page=${page}` as Route<string>);
}

/** One season's rankings; the season is lowercased for a readable URL. */
export function rankingsHref(
  season: string,
  year: number,
  mediaType: "ANIME" | "MANGA" = "ANIME",
): Route<string> {
  const typeParam = mediaType === "MANGA" ? "&type=manga" : "";
  return `/rankings?season=${season.toLowerCase()}&year=${year}${typeParam}` as Route<string>;
}

/** One anime's upcoming episodes as an iCalendar feed. */
export function calendarHref(id: number): Route<string> {
  return `/anime/${id}/calendar.ics` as Route<string>;
}

/** Chronological franchise/watch-order view for one title. */
export function franchiseHref(
  id: number,
  mediaType: "ANIME" | "MANGA" = "ANIME",
  includeAll = false,
): Route<string> {
  const base = mediaType === "MANGA" ? `/manga/${id}/franchise` : `/anime/${id}/franchise`;
  return `${base}${includeAll ? "?all=1" : ""}` as Route<string>;
}

/** All reviews for one title; page one and the default sort keep the clean URL. */
export function mediaReviewsHref(
  media: { id: number; type?: string | undefined },
  // Inline union: lib/ must not import the feature types layer.
  options: { page?: number | undefined; sort?: "rating" | "newest" | "score" | undefined } = {},
): Route<string> {
  const base = media.type === "MANGA" ? `/manga/${media.id}/reviews` : `/anime/${media.id}/reviews`;
  const params = new URLSearchParams();
  if (options.sort && options.sort !== "rating") params.set("sort", options.sort);
  if (options.page && options.page > 1) params.set("page", String(options.page));
  const query = params.toString();
  return `${base}${query ? `?${query}` : ""}` as Route<string>;
}

/** Full cast page for one title. */
export function mediaCastHref(
  media: { id: number; type?: string | undefined },
  page = 1,
): Route<string> {
  const base = media.type === "MANGA" ? `/manga/${media.id}/cast` : `/anime/${media.id}/cast`;
  return page > 1 ? (`${base}?page=${page}` as Route<string>) : (base as Route<string>);
}

/** Full streaming-episode list for one anime. */
export function episodesHref(id: number): Route<string> {
  return `/anime/${id}/episodes` as Route<string>;
}

/** Global activity feed; defaults keep the clean URL. */
export function activityHref(
  options: { type?: "all" | "text" | "list" | undefined; page?: number | undefined } = {},
): Route<string> {
  const params = new URLSearchParams();
  if (options.type && options.type !== "all") params.set("type", options.type);
  if (options.page && options.page > 1) params.set("page", String(options.page));
  const query = params.toString();
  return `/activity${query ? `?${query}` : ""}` as Route<string>;
}

/** One user's public activity feed. */
export function userActivityHref(
  name: string,
  options: { type?: "all" | "text" | "list" | undefined; page?: number | undefined } = {},
): Route<string> {
  const params = new URLSearchParams();
  if (options.type && options.type !== "all") params.set("type", options.type);
  if (options.page && options.page > 1) params.set("page", String(options.page));
  const query = params.toString();
  const base = `/user/${encodeURIComponent(name)}/activity`;
  return `${base}${query ? `?${query}` : ""}` as Route<string>;
}

/** Forum thread index under one sort. */
export function threadsHref(
  options: { sort?: "replied" | "viewed" | undefined; page?: number | undefined } = {},
): Route<string> {
  const params = new URLSearchParams();
  if (options.sort && options.sort !== "replied") params.set("sort", options.sort);
  if (options.page && options.page > 1) params.set("page", String(options.page));
  const query = params.toString();
  return `/threads${query ? `?${query}` : ""}` as Route<string>;
}

/** One forum thread; page one keeps the clean URL. */
export function threadHref(id: number, page = 1): Route<string> {
  return page > 1
    ? (`/thread/${id}?page=${page}` as Route<string>)
    : (`/thread/${id}` as Route<string>);
}

/** Community recommendation pairs, optionally anchored to one title. */
export function recommendationsHref(mediaId: number | null, page = 1): Route<string> {
  const params = new URLSearchParams();
  if (mediaId !== null) params.set("media", String(mediaId));
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return `/recommendations${query ? `?${query}` : ""}` as Route<string>;
}

/** The franchise route that matches a media entry's type. */
export function mediaFranchiseHref(
  media: {
    id: number;
    type?: string | undefined;
  },
  includeAll = false,
): Route<string> {
  return franchiseHref(media.id, media.type === "MANGA" ? "MANGA" : "ANIME", includeAll);
}
