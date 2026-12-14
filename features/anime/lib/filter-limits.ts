/**
 * Bounds shared by the URL parser and the search UI.
 *
 * Kept separate from `filter-core.ts` so a client component that only needs a
 * `maxLength` does not pull the parser (and its genre vocabulary) into its
 * chunk.
 */
export const MAX_SEARCH_CHARS = 80;
export const MAX_GENRE_FILTERS = 8;
export const MAX_TAG_FILTERS = 3;
export const MAX_TAG_CHARS = 48;
