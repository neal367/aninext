import type { Route } from "next";

/**
 * Canonical link to an anime detail page.
 *
 * With `typedRoutes` on, a template literal is a plain string and cannot be
 * assigned to `Route`; the app used to scatter `as Route<string>` across every
 * card, list and timeline — fifteen casts, each its own place to get the path
 * wrong. Keeping the cast behind one function means the route shape is stated
 * exactly once, and a route rename surfaces here instead of at fifteen call
 * sites.
 */
export function animeHref(id: number): Route<string> {
  return `/anime/${id}` as Route<string>;
}

/** Canonical link to a manga detail page. */
export function mangaHref(id: number): Route<string> {
  return `/manga/${id}` as Route<string>;
}

/**
 * Type-aware detail link. Manga IDs live in the same AniList namespace as
 * anime IDs, so the route has to follow the media type rather than the shape.
 */
export function mediaHref(media: { id: number; type?: string | undefined }): Route<string> {
  return media.type === "MANGA" ? mangaHref(media.id) : animeHref(media.id);
}

/** Canonical links for the staff, character and studio profile routes. */
export function staffHref(id: number): Route<string> {
  return `/staff/${id}` as Route<string>;
}

export function characterHref(id: number): Route<string> {
  return `/character/${id}` as Route<string>;
}

export function studioHref(id: number): Route<string> {
  return `/studio/${id}` as Route<string>;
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

/** Paginated review index; page one keeps the clean URL. */
export function reviewsHref(page: number): Route<string> {
  return page <= 1 ? "/reviews" : (`/reviews?page=${page}` as Route<string>);
}

/** One season's rankings; the season is lowercased for a readable URL. */
export function rankingsHref(season: string, year: number): Route<string> {
  return `/rankings?season=${season.toLowerCase()}&year=${year}` as Route<string>;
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
