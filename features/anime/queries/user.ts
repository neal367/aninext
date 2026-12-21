import "server-only";
import { cacheTag, cacheLife } from "next/cache";

import { AniListError } from "@/lib/anilist-errors";

import { ANIME_CACHE } from "../anime-cache";
import { compact } from "../lib/anime-nodes";
import {
  mediaListCollectionBatchResponseSchema,
  userFavouritesPageResponseSchema,
  userIdResponseSchema,
  userListBundleResponseSchema,
  userProfileResponseSchema,
} from "../lib/anime-schemas";
import { MEDIA_CARD_FIELDS, trimCardList, readAniList } from "./shared";

import type {
  Media,
  MediaListSort,
  MediaListStatus,
  MediaType,
  SearchPerson,
  SearchStudio,
  UserCustomLists,
  UserListGroup,
  UserListPage,
  UserProfile,
  UserStats,
} from "../types/anime";

const MEDIA_LIST_STATUSES: ReadonlySet<MediaListStatus> = new Set([
  "CURRENT",
  "PLANNING",
  "COMPLETED",
  "DROPPED",
  "PAUSED",
  "REPEATING",
]);

const MEDIA_LIST_SORTS: ReadonlySet<MediaListSort> = new Set([
  "UPDATED_TIME_DESC",
  "SCORE_DESC",
  "PROGRESS_DESC",
  "MEDIA_TITLE_ROMAJI",
  "MEDIA_POPULARITY_DESC",
]);

function normalizeUserName(name: string): string {
  // AniList usernames are case-insensitive. Lowercasing keeps cache keys and
  // cache tags in one entry per person instead of one per casing.
  return name.trim().slice(0, 50).toLowerCase();
}

const USER_STATS_INSIGHTS_FIELDS = `
  activityHistory { date amount level }
  favouredGenres { genre amount }
  favouredTags { tag { id name } amount }
  favouredActors { staff { id name { full native } image { medium large } favourites } amount }
  favouredStaff { staff { id name { full native } image { medium large } favourites } amount }
  favouredStudios { studio { id name isAnimationStudio favourites } amount }
`;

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
        anime {
          count meanScore minutesWatched episodesWatched
          statuses { status count }
          releaseYears { releaseYear count }
        }
        manga {
          count meanScore chaptersRead volumesRead
          statuses { status count }
          releaseYears { releaseYear count }
        }
      }
      stats { ${USER_STATS_INSIGHTS_FIELDS} }
      # The profile only previews five media and six people per group; the full
      # favourites page is a separate cached read. Requesting every favourite
      # here inflated the hot profile query for large accounts.
      favourites {
        anime(page: 1, perPage: 5) { nodes { ${MEDIA_CARD_FIELDS} } }
        manga(page: 1, perPage: 5) { nodes { ${MEDIA_CARD_FIELDS} } }
        characters(page: 1, perPage: 6) { nodes { id name { full } image { large medium } } }
        staff(page: 1, perPage: 6) { nodes { id name { full } image { large medium } } }
        studios(page: 1, perPage: 6) { nodes { id name isAnimationStudio favourites } }
      }
    }
  }
`;

function toUserStats(stats: UserStats): UserStats {
  return {
    count: stats.count,
    meanScore: stats.meanScore,
    minutesWatched: stats.minutesWatched,
    episodesWatched: stats.episodesWatched,
    chaptersRead: stats.chaptersRead,
    volumesRead: stats.volumesRead,
  };
}

export async function getUserProfile(name: string): Promise<UserProfile | null> {
  const key = normalizeUserName(name);
  if (!key) return null;
  return getUserProfileCached(key);
}

async function getUserProfileCached(key: string): Promise<UserProfile | null> {
  "use cache: remote";
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.user(key),
    ANIME_CACHE.userInsights(key),
    ANIME_CACHE.userStats(key),
  );
  cacheLife("detail");

  try {
    const parsed = await readAniList(userProfileResponseSchema, USER_PROFILE_QUERY, { name: key });
    const user = parsed.User;
    if (!user) return null;

    return {
      ...user,
      statistics: {
        anime: toUserStats(user.statistics.anime),
        manga: toUserStats(user.statistics.manga),
      },
      favourites: {
        anime: compact(user.favourites.anime.nodes),
        manga: compact(user.favourites.manga.nodes),
        characters: compact(user.favourites.characters.nodes),
        staff: compact(user.favourites.staff.nodes),
        studios: compact(user.favourites.studios.nodes),
      },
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
  const key = normalizeUserName(name);
  if (!key) return null;
  return getUserIdCached(key);
}

async function getUserIdCached(key: string): Promise<{ id: number; name: string } | null> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.user(key));
  cacheLife("detail");

  try {
    return (await readAniList(userIdResponseSchema, USER_ID_QUERY, { name: key })).User;
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return null;
    throw error;
  }
}

const USER_LIST_MEDIA_LIST_FIELDS = `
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
`;

// One profile list section bundle: the selected status page plus chunk 1 of
// both custom-list collections. Kept separate from the profile header bundle
// so switching list params does not re-fetch the profile or insights.
const USER_LIST_BUNDLE_QUERY = `
  query UserListBundle(
    $name: String, $type: MediaType, $status: MediaListStatus,
    $page: Int, $perPage: Int, $sort: MediaListSort
  ) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total hasNextPage }
      mediaList(userName: $name, type: $type, status: $status, sort: [$sort]) {
        ${USER_LIST_MEDIA_LIST_FIELDS}
      }
    }
    anime: MediaListCollection(userName: $name, type: ANIME, chunk: 1, perChunk: 500) {
      hasNextChunk
      lists { ${CUSTOM_LIST_GROUP_FIELDS} }
    }
    manga: MediaListCollection(userName: $name, type: MANGA, chunk: 1, perChunk: 500) {
      hasNextChunk
      lists { ${CUSTOM_LIST_GROUP_FIELDS} }
    }
  }
`;

export interface UserListBundle {
  list: UserListPage;
  customLists: UserCustomLists;
}

export async function getUserListBundle(
  name: string,
  type: MediaType,
  status: MediaListStatus,
  page: number,
  perPage = 25,
  sort: MediaListSort = "UPDATED_TIME_DESC",
): Promise<UserListBundle> {
  const key = normalizeUserName(name);
  const empty: UserListBundle = {
    list: { entries: [], pageInfo: { total: 0, hasNextPage: false } },
    customLists: { anime: [], manga: [] },
  };
  if (!key) return empty;
  const currentPage = Number.isSafeInteger(page) && page > 0 ? page : 1;
  const currentPerPage = Number.isSafeInteger(perPage) && perPage > 0 ? Math.min(50, perPage) : 25;
  const safeStatus: MediaListStatus = MEDIA_LIST_STATUSES.has(status) ? status : "CURRENT";
  const safeSort: MediaListSort = MEDIA_LIST_SORTS.has(sort) ? sort : "UPDATED_TIME_DESC";
  return getUserListBundleCached(
    key,
    type === "MANGA" ? "MANGA" : "ANIME",
    safeStatus,
    currentPage,
    currentPerPage,
    safeSort,
  );
}

async function getUserListBundleCached(
  key: string,
  type: MediaType,
  status: MediaListStatus,
  page: number,
  perPage: number,
  sort: MediaListSort,
): Promise<UserListBundle> {
  "use cache: remote";
  const empty: UserListBundle = {
    list: { entries: [], pageInfo: { total: 0, hasNextPage: false } },
    customLists: { anime: [], manga: [] },
  };
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.user(key),
    ANIME_CACHE.userList(key, type, status, page),
    ANIME_CACHE.userCustomLists(key, "ANIME"),
    ANIME_CACHE.userCustomLists(key, "MANGA"),
  );
  cacheLife("home");

  try {
    const parsed = await readAniList(userListBundleResponseSchema, USER_LIST_BUNDLE_QUERY, {
      name: key,
      type,
      status,
      page,
      perPage,
      sort,
    });
    const customAnime = new Map<string, CustomListAccumulator>();
    const customManga = new Map<string, CustomListAccumulator>();
    mergeCustomGroups(parsed.anime ?? null, customAnime);
    mergeCustomGroups(parsed.manga ?? null, customManga);
    let hasMoreAnime = parsed.anime?.hasNextChunk ?? false;
    let hasMoreManga = parsed.manga?.hasNextChunk ?? false;
    for (let chunk = 2; chunk <= 3 && (hasMoreAnime || hasMoreManga); chunk += 1) {
      const parsedChunk = await readAniList(
        mediaListCollectionBatchResponseSchema,
        MEDIA_LIST_COLLECTION_BATCH_QUERY,
        {
          name: key,
          chunk,
        },
      );
      mergeCustomGroups(parsedChunk.anime, customAnime);
      mergeCustomGroups(parsedChunk.manga, customManga);
      hasMoreAnime = parsedChunk.anime?.hasNextChunk ?? false;
      hasMoreManga = parsedChunk.manga?.hasNextChunk ?? false;
    }

    return {
      list: {
        entries: compact(parsed.Page.mediaList),
        pageInfo: parsed.Page.pageInfo,
      },
      customLists: {
        anime: finalizeCustomGroups(customAnime),
        manga: finalizeCustomGroups(customManga),
      },
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return empty;
    throw error;
  }
}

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
  const key = normalizeUserName(name);
  if (!key) return null;
  const currentPage = Number.isSafeInteger(page) && page > 0 ? page : 1;
  return getUserFavouritesPageCached(key, currentPage);
}

async function getUserFavouritesPageCached(
  key: string,
  currentPage: number,
): Promise<UserFavouritesPage | null> {
  "use cache: remote";
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.user(key),
    ANIME_CACHE.userFavouritesPage(key, currentPage),
  );
  cacheLife("detail");

  try {
    const parsed = await readAniList(userFavouritesPageResponseSchema, USER_FAVOURITES_PAGE_QUERY, {
      name: key,
      page: currentPage,
    });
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
