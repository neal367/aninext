import "server-only";
import { cacheTag, cacheLife } from "next/cache";

import { ANIME_CACHE } from "../anime-cache";
import { SEARCH_SORT_TO_API, type SearchParamsState } from "../lib/advanced-search";
import { compact } from "../lib/anime-nodes";
import {
  globalSearchResponseSchema,
  advancedMediaSearchResponseSchema,
  advancedPeopleSearchResponseSchema,
  advancedStudioSearchResponseSchema,
  advancedUserSearchResponseSchema,
} from "../lib/anime-schemas";
import { MAX_SEARCH_CHARS } from "../lib/filter-limits";
import { MEDIA_SUMMARY_FIELDS, MEDIA_CARD_FIELDS, trimCardList, readAniList } from "./shared";

import type { AdvancedSearchResult, GlobalSearchResults } from "../types/anime";

const SEARCH_USER_FIELDS = `
  id
  name
  avatar { medium large }
  statistics {
    anime { count minutesWatched }
    manga { count chaptersRead }
  }
`;

const GLOBAL_SEARCH_QUERY = `  query GlobalSearch($search: String) {
    anime: Page(page: 1, perPage: 12) {
      media(type: ANIME, search: $search, isAdult: false) {
        ${MEDIA_SUMMARY_FIELDS}
      }
    }
    manga: Page(page: 1, perPage: 12) {
      media(type: MANGA, search: $search, isAdult: false) {
        ${MEDIA_SUMMARY_FIELDS}
      }
    }
    characters: Page(page: 1, perPage: 12) {
      characters(search: $search) {
        id
        name { full }
        image { large medium }
      }
    }
    staff: Page(page: 1, perPage: 12) {
      staff(search: $search) {
        id
        name { full }
        image { large medium }
      }
    }
    studios: Page(page: 1, perPage: 12) {
      studios(search: $search) {
        id
        name
        isAnimationStudio
        favourites
      }
    }
    users: Page(page: 1, perPage: 12) {
      users(search: $search, sort: [SEARCH_MATCH]) {
        ${SEARCH_USER_FIELDS}
      }
    }
  }
`;

/**
 * Smaller sibling of GLOBAL_SEARCH_QUERY for the command palette. The palette
 * shows at most a handful of rows per group; asking AniList for twelve of each
 * on every keystroke was pure pressure on a 30 req/min budget.
 */
const PALETTE_SEARCH_QUERY = `  query PaletteSearch($search: String) {
    anime: Page(page: 1, perPage: 4) {
      media(type: ANIME, search: $search, isAdult: false) {
        ${MEDIA_SUMMARY_FIELDS}
      }
    }
    manga: Page(page: 1, perPage: 4) {
      media(type: MANGA, search: $search, isAdult: false) {
        ${MEDIA_SUMMARY_FIELDS}
      }
    }
    characters: Page(page: 1, perPage: 3) {
      characters(search: $search) {
        id
        name { full native }
        image { large medium }
      }
    }
    staff: Page(page: 1, perPage: 3) {
      staff(search: $search) {
        id
        name { full native }
        image { large medium }
      }
    }
    studios: Page(page: 1, perPage: 3) {
      studios(search: $search) {
        id
        name
        isAnimationStudio
        favourites
      }
    }
    users: Page(page: 1, perPage: 2) {
      users(search: $search, sort: [SEARCH_MATCH]) {
        id
        name
        avatar { medium }
      }
    }
  }
`;

/**
 * Normalize the user-controlled search term before it becomes a cache key.
 * AniList search is case-insensitive, so padding/casing-equivalent URL
 * spellings and palette calls share one entry.
 */
function normalizeSearchTerm(query: string): string {
  return query.trim().slice(0, MAX_SEARCH_CHARS).toLowerCase();
}

export async function getGlobalSearch(query: string): Promise<GlobalSearchResults> {
  return getGlobalSearchCached(normalizeSearchTerm(query));
}

async function getGlobalSearchCached(search: string): Promise<GlobalSearchResults> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.search);
  cacheLife("static");

  if (!search) {
    return { anime: [], manga: [], characters: [], staff: [], studios: [], users: [] };
  }

  // Typed search is long-tail: the low-priority queue keeps a flood of unique
  // queries from spending the reserve held for page reads.
  const parsed = await readAniList(
    globalSearchResponseSchema,
    GLOBAL_SEARCH_QUERY,
    { search },
    { retries: 2, priority: "low" },
  );

  return {
    anime: trimCardList(parsed.anime.media),
    manga: trimCardList(parsed.manga.media),
    characters: compact(parsed.characters.characters),
    staff: compact(parsed.staff.staff),
    studios: compact(parsed.studios.studios),
    users: compact(parsed.users.users),
  };
}

/** Cached, reduced-width lookup used by the command palette type-ahead. */
export async function getPaletteSearch(query: string): Promise<GlobalSearchResults> {
  return getPaletteSearchCached(normalizeSearchTerm(query));
}

async function getPaletteSearchCached(search: string): Promise<GlobalSearchResults> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.search);
  cacheLife("static");

  if (search.length < 2) {
    return { anime: [], manga: [], characters: [], staff: [], studios: [], users: [] };
  }

  // Palette lookups are speculative: one retry and low queue priority keep a
  // typing burst from delaying the page read the reader actually opened.
  const parsed = await readAniList(
    globalSearchResponseSchema,
    PALETTE_SEARCH_QUERY,
    { search },
    { retries: 1, priority: "low" },
  );

  return {
    anime: trimCardList(parsed.anime.media),
    manga: trimCardList(parsed.manga.media),
    characters: compact(parsed.characters.characters),
    staff: compact(parsed.staff.staff),
    studios: compact(parsed.studios.studios),
    users: compact(parsed.users.users),
  };
}

const ADVANCED_MEDIA_SEARCH_QUERY = `
  query AdvancedMediaSearch(
    $type: MediaType, $search: String, $page: Int, $perPage: Int,
    $genreIn: [String], $year: Int, $scoreGreater: Int,
    $formatIn: [MediaFormat], $statusIn: [MediaStatus], $sort: [MediaSort],
    $startDateGreater: FuzzyDateInt, $startDateLesser: FuzzyDateInt
  ) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total hasNextPage }
      media(
        type: $type
        search: $search
        sort: $sort
        genre_in: $genreIn
        seasonYear: $year
        averageScore_greater: $scoreGreater
        format_in: $formatIn
        status_in: $statusIn
        startDate_greater: $startDateGreater
        startDate_lesser: $startDateLesser
        isAdult: false
      ) {
        ${MEDIA_CARD_FIELDS}
      }
    }
  }
`;

const ADVANCED_CHARACTER_SEARCH_QUERY = `
  query AdvancedCharacterSearch($search: String, $page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total hasNextPage }
      characters(search: $search) {
        id
        name { full native }
        image { medium large }
        favourites
      }
    }
  }
`;

const ADVANCED_STAFF_SEARCH_QUERY = `
  query AdvancedStaffSearch($search: String, $page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total hasNextPage }
      staff(search: $search) {
        id
        name { full native }
        image { medium large }
        favourites
      }
    }
  }
`;

const ADVANCED_USER_SEARCH_QUERY = `
  query AdvancedUserSearch($search: String, $page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total hasNextPage }
      users(search: $search, sort: [SEARCH_MATCH]) {
        ${SEARCH_USER_FIELDS}
      }
    }
  }
`;

const ADVANCED_STUDIO_SEARCH_QUERY = `
  query AdvancedStudioSearch($search: String, $page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total hasNextPage }
      studios(search: $search) {
        id
        name
        isAnimationStudio
        favourites
      }
    }
  }
`;

export async function getAdvancedSearch(params: SearchParamsState): Promise<AdvancedSearchResult> {
  if (params.type === "all") throw new Error("Advanced search requires a concrete type");

  const query = normalizeSearchTerm(params.query);
  const page = Number.isSafeInteger(params.page) && params.page > 0 ? params.page : 1;
  return getAdvancedSearchCached(
    params.type,
    query,
    page,
    params.year,
    params.score,
    params.genre,
    params.format,
    params.status,
    params.sort,
  );
}

type ConcreteSearchType = Exclude<SearchParamsState["type"], "all">;

async function getAdvancedSearchCached(
  type: ConcreteSearchType,
  query: string,
  page: number,
  year: number | undefined,
  score: number | undefined,
  genre: string | undefined,
  format: SearchParamsState["format"],
  status: SearchParamsState["status"],
  sort: SearchParamsState["sort"],
): Promise<AdvancedSearchResult> {
  "use cache: remote";
  const params: SearchParamsState = { query, type, page, year, score, genre, format, status, sort };

  const hash = [
    params.type,
    params.query,
    params.page,
    params.year,
    params.score,
    params.genre,
    params.format,
    params.status,
    params.sort,
  ]
    .map((value) => (value === undefined ? "" : encodeURIComponent(String(value))))
    .join(":");
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.search, ANIME_CACHE.searchQuery(hash));
  cacheLife("static");

  if (params.type === "anime" || params.type === "manga") {
    const isManga = params.type === "manga";
    // Typed search is user input, so every term is a fresh cache key.
    const parsed = await readAniList(
      advancedMediaSearchResponseSchema,
      ADVANCED_MEDIA_SEARCH_QUERY,
      {
        type: isManga ? "MANGA" : "ANIME",
        search: params.query,
        page: params.page,
        perPage: 25,
        genreIn: params.genre ? [params.genre] : undefined,
        formatIn: params.format ? [params.format] : undefined,
        statusIn: params.status ? [params.status] : undefined,
        sort: [
          params.sort && Object.hasOwn(SEARCH_SORT_TO_API, params.sort)
            ? SEARCH_SORT_TO_API[params.sort]
            : "SEARCH_MATCH",
        ],
        year: isManga ? undefined : params.year,
        scoreGreater: params.score !== undefined ? Math.max(0, params.score - 1) : undefined,
        startDateGreater:
          isManga && params.year !== undefined ? (params.year - 1) * 10_000 + 1231 : undefined,
        startDateLesser:
          isManga && params.year !== undefined ? (params.year + 1) * 10_000 + 101 : undefined,
      },
      { retries: 2, priority: "low" },
    );
    return {
      type: params.type,
      media: trimCardList(parsed.Page.media),
      pageInfo: parsed.Page.pageInfo,
    };
  }

  if (params.type === "characters" || params.type === "staff") {
    const query =
      params.type === "characters" ? ADVANCED_CHARACTER_SEARCH_QUERY : ADVANCED_STAFF_SEARCH_QUERY;
    const parsed = await readAniList(
      advancedPeopleSearchResponseSchema,
      query,
      {
        search: params.query,
        page: params.page,
        perPage: 24,
      },
      { retries: 2, priority: "low" },
    );
    return {
      type: params.type,
      people:
        params.type === "characters" ? (parsed.Page.characters ?? []) : (parsed.Page.staff ?? []),
      pageInfo: parsed.Page.pageInfo,
    };
  }

  if (params.type === "users") {
    const parsed = await readAniList(
      advancedUserSearchResponseSchema,
      ADVANCED_USER_SEARCH_QUERY,
      {
        search: params.query,
        page: params.page,
        perPage: 24,
      },
      { retries: 2, priority: "low" },
    );
    return { type: "users", users: parsed.Page.users, pageInfo: parsed.Page.pageInfo };
  }

  const parsed = await readAniList(
    advancedStudioSearchResponseSchema,
    ADVANCED_STUDIO_SEARCH_QUERY,
    {
      search: params.query,
      page: params.page,
      perPage: 24,
    },
    { retries: 2, priority: "low" },
  );
  return {
    type: "studios",
    studios: parsed.Page.studios,
    pageInfo: parsed.Page.pageInfo,
  };
}
