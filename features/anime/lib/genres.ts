/**
 * AniList's genre vocabulary.
 *
 * This is a closed set of nineteen values and the only thing the app ever asked
 * the API for that never changes in practice, so it is a constant rather than a
 * cached read: serving it from here removes an origin call from every cold
 * homepage and browse render.
 *
 * It lives in `lib/` (not `anime-queries.ts`) because it is pure data: the
 * query module is `server-only`, and a constant should not force a server
 * boundary on any component that wants to render the list.
 */
export const GENRES = [
  "Action",
  "Adventure",
  "Comedy",
  "Drama",
  "Ecchi",
  "Fantasy",
  "Hentai",
  "Horror",
  "Mahou Shoujo",
  "Mecha",
  "Music",
  "Mystery",
  "Psychological",
  "Romance",
  "Sci-Fi",
  "Slice of Life",
  "Sports",
  "Supernatural",
  "Thriller",
] as const;

export type Genre = (typeof GENRES)[number];

export function isGenre(value: string): value is Genre {
  return (GENRES as readonly string[]).includes(value);
}
