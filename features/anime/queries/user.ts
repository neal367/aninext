import "server-only";
import { cacheTag, cacheLife } from "next/cache";

import { anilistFetch } from "@/lib/anilist";
import { AniListError } from "@/lib/anilist-errors";

import { ANIME_CACHE } from "../anime-cache";
import { compact } from "../lib/anime-nodes";
import {
  mediaListCollectionBatchResponseSchema,
  parseAniList,
  userFavouritesPageResponseSchema,
  userIdResponseSchema,
  userInsightsResponseSchema,
  userListResponseSchema,
  userProfileResponseSchema,
} from "../lib/anime-schemas";
import { MEDIA_CARD_FIELDS, trimCardList } from "./shared";

import type {
  Media,
  MediaListSort,
  MediaListStatus,
  MediaType,
  SearchPerson,
  SearchStudio,
  UserInsights,
  UserListGroup,
  UserListPage,
  UserProfile,
  UserStatsInsights,
} from "../types/anime";

function normalizeUserName(name: string): string {
  return name.trim().slice(0, 50);
}

const USER_PROFILE_QUERY = `
  query UserProfile($name: String) {
    User(name: $name) {
      id
      name
      about(asHtml: true)
      avatar { large medium }
      bannerImage
      createdAt
      siteUrl
      statistics {
        anime { count meanScore minutesWatched episodesWatched }
        manga { count meanScore chaptersRead volumesRead }
      }
      # The profile only previews five media and six people per group; the full
      # favourites page is a separate cached read. Requesting every favourite
      # here inflated the hot profile query for large accounts.
      favourites {
        anime(page: 1, perPage: 5) { nodes { ${MEDIA_CARD_FIELDS} } }
        manga(page: 1, perPage: 5) { nodes { ${MEDIA_CARD_FIELDS} } }
        characters(page: 1, perPage: 6) { nodes { id name { full } image { medium } } }
        staff(page: 1, perPage: 6) { nodes { id name { full } image { medium } } }
        studios(page: 1, perPage: 6) { nodes { id name isAnimationStudio favourites } }
      }
    }
  }
`;

export async function getUserProfile(name: string): Promise<UserProfile | null> {
  "use cache: remote";
  const key = normalizeUserName(name);
  if (!key) return null;
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.user(key));
  cacheLife("detail");

  try {
    const data = await anilistFetch<unknown>(USER_PROFILE_QUERY, { name: key });
    const parsed = parseAniList(userProfileResponseSchema, data);
    const user = parsed.User;
    if (!user) return null;

    return {
      ...user,
      favourites: {
        anime: compact(user.favourites.anime.nodes),
        manga: compact(user.favourites.manga.nodes),
        characters: compact(user.favourites.characters.nodes),
        staff: compact(user.favourites.staff.nodes),
        studios: compact(user.favourites.studios.nodes),
      },
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return null;
    throw error;
  }
}

const USER_ID_QUERY = `
  query UserId($name: String) {
    User(name: $name) {
      id
      name
    }
  }
`;

/** Slug-to-id lookup for pages (like activity) that only need the user id. */
export async function getUserId(name: string): Promise<{ id: number; name: string } | null> {
  "use cache: remote";
  const key = normalizeUserName(name);
  if (!key) return null;
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.user(key));
  cacheLife("detail");

  try {
    const data = await anilistFetch<unknown>(USER_ID_QUERY, { name: key });
    return parseAniList(userIdResponseSchema, data).User;
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return null;
    throw error;
  }
}

const USER_INSIGHTS_QUERY = `
  query UserInsights($name: String) {
    User(name: $name) {
      statistics {
        anime {
          statuses { status count }
          releaseYears { releaseYear count }
        }
        manga {
          statuses { status count }
          releaseYears { releaseYear count }
        }
      }
      stats {
        activityHistory { date amount level }
        favouredGenres { genre amount }
        favouredTags { tag { id name } amount }
        favouredActors { staff { id name { full native } image { medium large } favourites } amount }
        favouredStaff { staff { id name { full native } image { medium large } favourites } amount }
        favouredStudios { studio { id name isAnimationStudio favourites } amount }
      }
    }
  }
`;

export interface UserProfileInsights {
  insights: UserInsights;
  stats: UserStatsInsights | null;
}

/**
 * Both insight blocks for one profile, in one `User` query. Splitting them
 * into two origin calls doubled the cold profile page's paced request chain
 * for data that always renders in the same section.
 */
export async function getUserInsights(name: string): Promise<UserProfileInsights | null> {
  "use cache: remote";
  const key = normalizeUserName(name);
  if (!key) return null;
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.userInsights(key), ANIME_CACHE.userStats(key));
  cacheLife("detail");

  try {
    const data = await anilistFetch<unknown>(USER_INSIGHTS_QUERY, { name: key });
    const parsed = parseAniList(userInsightsResponseSchema, data);
    const user = parsed.User;
    if (!user) return null;

    return {
      insights: {
        anime: {
          statuses: compact(user.statistics.anime.statuses),
          releaseYears: compact(user.statistics.anime.releaseYears),
        },
        manga: {
          statuses: compact(user.statistics.manga.statuses),
          releaseYears: compact(user.statistics.manga.releaseYears),
        },
      },
      stats: user.stats ?? null,
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return null;
    throw error;
  }
}

const USER_LIST_QUERY = `  query UserList($name: String, $type: MediaType, $status: MediaListStatus, $page: Int, $perPage: Int, $sort: MediaListSort) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total hasNextPage }
      mediaList(userName: $name, type: $type, status: $status, sort: [$sort]) {
        id
        status
        progress
        progressVolumes
        score(format: POINT_10_DECIMAL)
        updatedAt
        notes
        repeat
        priority
        startedAt { year month day }
        completedAt { year month day }
        media {
          id
          type
          title { romaji english userPreferred }
          coverImage { large medium color }
          format
          status
          episodes
          chapters
          volumes
          averageScore
        }
      }
    }
  }
`;

export async function getUserList(
  name: string,
  type: MediaType,
  status: MediaListStatus,
  page: number,
  perPage = 25,
  sort: MediaListSort = "UPDATED_TIME_DESC",
): Promise<UserListPage> {
  "use cache: remote";
  const key = normalizeUserName(name);
  if (!key) {
    return { entries: [], pageInfo: { total: 0, hasNextPage: false } };
  }
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.userList(key, type, status, page));
  cacheLife("home");

  try {
    const data = await anilistFetch<unknown>(USER_LIST_QUERY, {
      name: key,
      type,
      status,
      page,
      perPage,
      sort,
    });
    const parsed = parseAniList(userListResponseSchema, data);

    return {
      entries: compact(parsed.Page.mediaList),
      pageInfo: parsed.Page.pageInfo,
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) {
      return { entries: [], pageInfo: { total: 0, hasNextPage: false } };
    }
    throw error;
  }
}

const CUSTOM_LIST_ENTRY_FIELDS = `
  id
  status
  score(format: POINT_10_DECIMAL)
  progress
  repeat
  startedAt { year month day }
  completedAt { year month day }
  media {
    id
    type
    title { romaji english userPreferred }
    coverImage { large medium color }
    format
    status
    episodes
    chapters
    volumes
    averageScore
  }
`;

const CUSTOM_LIST_GROUP_FIELDS = `
  name
  isCustomList
  status
  entries { ${CUSTOM_LIST_ENTRY_FIELDS} }
`;

// Both media types in one request per chunk. The profile page used to issue a
// separate up-to-three-chunk walk for anime and manga (six paced calls worst
// case); aliases halve that and the chunk loop stops as soon as both types
// report no next chunk.
const MEDIA_LIST_COLLECTION_BATCH_QUERY = `
  query MediaListCollectionBatch($name: String, $chunk: Int) {
    anime: MediaListCollection(userName: $name, type: ANIME, chunk: $chunk, perChunk: 500) {
      hasNextChunk
      lists { ${CUSTOM_LIST_GROUP_FIELDS} }
    }
    manga: MediaListCollection(userName: $name, type: MANGA, chunk: $chunk, perChunk: 500) {
      hasNextChunk
      lists { ${CUSTOM_LIST_GROUP_FIELDS} }
    }
  }
`;

const CUSTOM_LIST_PREVIEW_LIMIT = 10;

interface CustomListAccumulator {
  group: UserListGroup;
  seen: Set<number>;
  total: number;
}

function mergeCustomGroups(
  collection: { lists: UserListGroup[] } | null,
  target: Map<string, CustomListAccumulator>,
) {
  if (!collection) return;
  for (const group of collection.lists) {
    if (!group.isCustomList) continue;
    let accumulator = target.get(group.name);
    if (!accumulator) {
      accumulator = {
        group: { ...group, entries: [] },
        seen: new Set(),
        total: 0,
      };
      target.set(group.name, accumulator);
    }
    for (const entry of group.entries) {
      if (accumulator.seen.has(entry.id)) continue;
      accumulator.seen.add(entry.id);
      accumulator.total += 1;
      if (accumulator.group.entries.length < CUSTOM_LIST_PREVIEW_LIMIT) {
        accumulator.group.entries.push(entry);
      }
    }
  }
}

function finalizeCustomGroups(target: Map<string, CustomListAccumulator>): UserListGroup[] {
  return [...target.values()]
    .filter((accumulator) => accumulator.total > 0)
    .map((accumulator) => ({ ...accumulator.group, totalEntries: accumulator.total }))
    .sort(
      (a, b) =>
        (b.totalEntries ?? b.entries.length) - (a.totalEntries ?? a.entries.length) ||
        a.name.localeCompare(b.name),
    );
}

export interface UserCustomLists {
  anime: UserListGroup[];
  manga: UserListGroup[];
}

/**
 * A user's custom (named) public lists for both media types. Chunks slice
 * every list proportionally, so up to three chunks are merged by list name;
 * the filter to custom lists happens inside the cached function and entries
 * are capped to the profile preview (kept with `totalEntries` for the count).
 */
export async function getUserCustomLists(name: string): Promise<UserCustomLists> {
  "use cache: remote";
  const key = normalizeUserName(name);
  if (!key) return { anime: [], manga: [] };
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.user(key),
    ANIME_CACHE.userCustomLists(key, "ANIME"),
    ANIME_CACHE.userCustomLists(key, "MANGA"),
  );
  cacheLife("detail");

  const anime = new Map<string, CustomListAccumulator>();
  const manga = new Map<string, CustomListAccumulator>();
  try {
    for (let chunk = 1; chunk <= 3; chunk++) {
      const data = await anilistFetch<unknown>(MEDIA_LIST_COLLECTION_BATCH_QUERY, {
        name: key,
        chunk,
      });
      const parsed = parseAniList(mediaListCollectionBatchResponseSchema, data);
      mergeCustomGroups(parsed.anime, anime);
      mergeCustomGroups(parsed.manga, manga);
      const hasMoreAnime = parsed.anime?.hasNextChunk ?? false;
      const hasMoreManga = parsed.manga?.hasNextChunk ?? false;
      if (!hasMoreAnime && !hasMoreManga) break;
    }
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return { anime: [], manga: [] };
    throw error;
  }

  return { anime: finalizeCustomGroups(anime), manga: finalizeCustomGroups(manga) };
}

const USER_FAVOURITES_PAGE_QUERY = `
  query UserFavouritesPage($name: String, $page: Int) {
    User(name: $name) {
      favourites {
        anime(page: $page, perPage: 25) {
          pageInfo { total hasNextPage }
          nodes { ${MEDIA_CARD_FIELDS} }
        }
        manga(page: $page, perPage: 25) {
          pageInfo { total hasNextPage }
          nodes { ${MEDIA_CARD_FIELDS} }
        }
        characters(page: $page, perPage: 25) {
          pageInfo { total hasNextPage }
          nodes { id name { full native } image { medium large } favourites }
        }
        staff(page: $page, perPage: 25) {
          pageInfo { total hasNextPage }
          nodes { id name { full native } image { medium large } favourites }
        }
        studios(page: $page, perPage: 25) {
          pageInfo { total hasNextPage }
          nodes { id name isAnimationStudio favourites }
        }
      }
    }
  }
`;

export interface UserFavouritesPage {
  anime: Media[];
  manga: Media[];
  characters: SearchPerson[];
  staff: SearchPerson[];
  studios: SearchStudio[];
  hasNextPage: boolean;
}

/** One page of a user's favourites across all five groups, in lockstep. */
export async function getUserFavouritesPage(
  name: string,
  page: number,
): Promise<UserFavouritesPage | null> {
  "use cache: remote";
  const key = normalizeUserName(name);
  if (!key) return null;
  const currentPage = Number.isSafeInteger(page) && page > 0 ? page : 1;
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.userFavouritesPage(key, currentPage));
  cacheLife("detail");

  try {
    const data = await anilistFetch<unknown>(USER_FAVOURITES_PAGE_QUERY, {
      name: key,
      page: currentPage,
    });
    const parsed = parseAniList(userFavouritesPageResponseSchema, data);
    const favourites = parsed.User?.favourites;
    if (!favourites) return null;
    return {
      anime: trimCardList(favourites.anime.nodes),
      manga: trimCardList(favourites.manga.nodes),
      characters: favourites.characters.nodes,
      staff: favourites.staff.nodes,
      studios: favourites.studios.nodes,
      hasNextPage:
        favourites.anime.pageInfo.hasNextPage ||
        favourites.manga.pageInfo.hasNextPage ||
        favourites.characters.pageInfo.hasNextPage ||
        favourites.staff.pageInfo.hasNextPage ||
        favourites.studios.pageInfo.hasNextPage,
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return null;
    throw error;
  }
}
