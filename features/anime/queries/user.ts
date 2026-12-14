import "server-only";
import { cacheTag, cacheLife } from "next/cache";

import { anilistFetch } from "@/lib/anilist";
import { AniListError } from "@/lib/anilist-errors";

import { ANIME_CACHE } from "../anime-cache";
import { compact } from "../lib/anime-nodes";
import {
  parseAniList,
  userFavouritesPageResponseSchema,
  userInsightsResponseSchema,
  userListResponseSchema,
  userProfileResponseSchema,
  userStatsInsightsResponseSchema,
  mediaListCollectionResponseSchema,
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
      favourites {
        anime { nodes { ${MEDIA_CARD_FIELDS} } }
        manga { nodes { ${MEDIA_CARD_FIELDS} } }
        characters { nodes { id name { full } image { medium } } }
        staff { nodes { id name { full } image { medium } } }
        studios { nodes { id name isAnimationStudio favourites } }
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
    }
  }
`;

export async function getUserInsights(name: string): Promise<UserInsights | null> {
  "use cache: remote";
  const key = normalizeUserName(name);
  if (!key) return null;
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.userInsights(key));
  cacheLife("detail");

  try {
    const data = await anilistFetch<unknown>(USER_INSIGHTS_QUERY, { name: key });
    const parsed = parseAniList(userInsightsResponseSchema, data);
    const user = parsed.User;
    if (!user) return null;

    return {
      anime: {
        statuses: compact(user.statistics.anime.statuses),
        releaseYears: compact(user.statistics.anime.releaseYears),
      },
      manga: {
        statuses: compact(user.statistics.manga.statuses),
        releaseYears: compact(user.statistics.manga.releaseYears),
      },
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

const USER_STATS_INSIGHTS_QUERY = `
  query UserStatsInsights($name: String) {
    User(name: $name) {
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

/** `User.stats` favoured aggregates + activity history for the insights panel. */
export async function getUserStatsInsights(name: string): Promise<UserStatsInsights | null> {
  "use cache: remote";
  const key = normalizeUserName(name);
  if (!key) return null;
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.userStats(key));
  cacheLife("detail");

  try {
    const data = await anilistFetch<unknown>(USER_STATS_INSIGHTS_QUERY, { name: key });
    const parsed = parseAniList(userStatsInsightsResponseSchema, data);
    return parsed.User?.stats ?? null;
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return null;
    throw error;
  }
}

const MEDIA_LIST_COLLECTION_QUERY = `
  query MediaListCollection($name: String, $type: MediaType, $chunk: Int) {
    MediaListCollection(userName: $name, type: $type, chunk: $chunk, perChunk: 500) {
      hasNextChunk
      lists {
        name
        isCustomList
        status
        entries {
          id
          status
          score(format: POINT_10_DECIMAL)
          progress
          progressVolumes
          repeat
          priority
          notes
          startedAt { year month day }
          completedAt { year month day }
          updatedAt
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
  }
`;

/**
 * A user's custom (named) public lists for one media type. Chunks slice
 * every list proportionally, so up to three chunks are merged by list name;
 * the filter to custom lists happens inside the cached function so the
 * cache entry only carries what the profile renders.
 */
export async function getUserCustomLists(name: string, type: MediaType): Promise<UserListGroup[]> {
  "use cache: remote";
  const key = normalizeUserName(name);
  if (!key) return [];
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.userCustomLists(key, type));
  cacheLife("detail");

  const merged = new Map<string, UserListGroup>();
  try {
    for (let chunk = 1; chunk <= 3; chunk++) {
      const data = await anilistFetch<unknown>(MEDIA_LIST_COLLECTION_QUERY, {
        name: key,
        type,
        chunk,
      });
      const parsed = parseAniList(mediaListCollectionResponseSchema, data);
      const collection = parsed.MediaListCollection;
      if (!collection) break;
      for (const group of collection.lists) {
        if (!group.isCustomList) continue;
        const existing = merged.get(group.name);
        if (existing) {
          const seen = new Set(existing.entries.map((entry) => entry.id));
          for (const entry of group.entries) {
            if (!seen.has(entry.id)) existing.entries.push(entry);
          }
        } else {
          merged.set(group.name, { ...group, entries: [...group.entries] });
        }
      }
      if (!collection.hasNextChunk) break;
    }
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return [];
    throw error;
  }

  return [...merged.values()]
    .filter((group) => group.entries.length > 0)
    .sort((a, b) => b.entries.length - a.entries.length || a.name.localeCompare(b.name));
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
