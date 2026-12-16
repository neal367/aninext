import "server-only";
import { cacheTag, cacheLife } from "next/cache";

import { anilistFetch } from "@/lib/anilist";
import { AniListError } from "@/lib/anilist-errors";

import { ANIME_CACHE } from "../anime-cache";
import { compact } from "../lib/anime-nodes";
import {
  parseAniList,
  popularCharactersResponseSchema,
  popularStaffResponseSchema,
  popularStudiosResponseSchema,
  characterProfileResponseSchema,
  staffProfileResponseSchema,
  studioProfileResponseSchema,
} from "../lib/anime-schemas";
import { studioSortToApi } from "../lib/studio";

import type { StudioParams } from "../lib/studio";
import type {
  CharacterProfile,
  EntityMedia,
  SearchPerson,
  SearchStudio,
  StaffProfile,
  StudioProfile,
} from "../types/anime";

const POPULAR_CHARACTERS_QUERY = `
  query PopularCharacters($page: Int) {
    Page(page: $page, perPage: 50) {
      pageInfo { total hasNextPage }
      characters(sort: [FAVOURITES_DESC]) {
        id
        name { full native }
        image { large medium }
        favourites
      }
    }
  }
`;

const POPULAR_STAFF_QUERY = `
  query PopularStaff($page: Int) {
    Page(page: $page, perPage: 50) {
      pageInfo { total hasNextPage }
      staff(sort: [FAVOURITES_DESC]) {
        id
        name { full native }
        image { large medium }
        favourites
      }
    }
  }
`;

export interface PopularPeople {
  people: SearchPerson[];
  pageInfo: { total: number; hasNextPage: boolean };
}

export async function getPopularCharacters(page = 1): Promise<PopularPeople> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.popularPeople("characters", page));
  cacheLife("home");

  const data = await anilistFetch<unknown>(POPULAR_CHARACTERS_QUERY, { page });
  const parsed = parseAniList(popularCharactersResponseSchema, data);
  return { people: compact(parsed.Page.characters), pageInfo: parsed.Page.pageInfo };
}

export async function getPopularStaff(page = 1): Promise<PopularPeople> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.popularPeople("staff", page));
  cacheLife("home");

  const data = await anilistFetch<unknown>(POPULAR_STAFF_QUERY, { page });
  const parsed = parseAniList(popularStaffResponseSchema, data);
  return { people: compact(parsed.Page.staff), pageInfo: parsed.Page.pageInfo };
}

const POPULAR_STUDIOS_QUERY = `
  query PopularStudios($page: Int) {
    Page(page: $page, perPage: 50) {
      pageInfo { total hasNextPage }
      studios(sort: [FAVOURITES_DESC]) {
        id
        name
        isAnimationStudio
        favourites
      }
    }
  }
`;

export interface PopularStudios {
  studios: SearchStudio[];
  pageInfo: { total: number; hasNextPage: boolean };
}

export async function getPopularStudios(page = 1): Promise<PopularStudios> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.popularPeople("studios", page));
  cacheLife("home");

  const data = await anilistFetch<unknown>(POPULAR_STUDIOS_QUERY, { page });
  const parsed = parseAniList(popularStudiosResponseSchema, data);
  return { studios: parsed.Page.studios, pageInfo: parsed.Page.pageInfo };
}

const ENTITY_MEDIA_FIELDS = `
  id
  type
  title { romaji english userPreferred }
  coverImage { large medium color }
  format
  seasonYear
  averageScore
`;

function isAnimeEntity(edge: { node: EntityMedia }): boolean {
  return edge.node.type === "ANIME";
}

const STAFF_PROFILE_QUERY = `
  query StaffProfile($id: Int) {
    Staff(id: $id) {
      id
      name { full native }
      image { large medium }
      description(asHtml: true)
      language: languageV2
      primaryOccupations
      gender
      dateOfBirth { year month day }
      dateOfDeath { year month day }
      age
      yearsActive
      homeTown
      bloodType
      height { initial { metric imperial } min { metric imperial } max { metric imperial } }
      favourites
      siteUrl
      staffMedia(sort: [POPULARITY_DESC], page: 1, perPage: 24) {
        edges {
          staffRole
          node { ${ENTITY_MEDIA_FIELDS} }
        }
      }
      characterMedia(sort: [POPULARITY_DESC], page: 1, perPage: 24) {
        edges {
          characters { id name { full } image { large medium } }
          node { ${ENTITY_MEDIA_FIELDS} }
        }
      }
    }
  }
`;

const CHARACTER_PROFILE_QUERY = `
  query CharacterProfile($id: Int) {
    Character(id: $id) {
      id
      name { full native alternative }
      image { large medium }
      description(asHtml: true)
      gender
      dateOfBirth { year month day }
      age
      bloodType
      height { initial { metric imperial } min { metric imperial } max { metric imperial } }
      favourites
      siteUrl
      media(sort: [POPULARITY_DESC], page: 1, perPage: 24) {
        edges {
          characterRole
          voiceActors(language: JAPANESE) { id name { full } }
          voiceActorsEnglish: voiceActors(language: ENGLISH) { id name { full } }
          node { ${ENTITY_MEDIA_FIELDS} }
        }
      }
    }
  }
`;

const STUDIO_PROFILE_QUERY = `
  query StudioProfile($id: Int, $page: Int, $sort: [MediaSort], $isMain: Boolean) {
    Studio(id: $id) {
      id
      name
      isAnimationStudio
      favourites
      siteUrl
      media(page: $page, perPage: 24, sort: $sort, isMain: $isMain) {
        pageInfo { total hasNextPage }
        edges {
          isMainStudio
          node { ${ENTITY_MEDIA_FIELDS} }
        }
      }
    }
  }
`;

export async function getStaffProfile(id: number): Promise<StaffProfile | null> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.staffProfile(id));
  cacheLife("detail");

  try {
    const data = await anilistFetch<unknown>(STAFF_PROFILE_QUERY, { id });
    const parsed = parseAniList(staffProfileResponseSchema, data);
    const staff = parsed.Staff;
    if (!staff) return null;

    const { staffMedia, characterMedia, ...profile } = staff;
    return {
      ...profile,
      // Manga credits belong on the profile too; voice roles are anime-only.
      staffMedia: staffMedia.edges,
      characterMedia: characterMedia.edges.filter(isAnimeEntity),
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return null;
    throw error;
  }
}

export async function getCharacterProfile(id: number): Promise<CharacterProfile | null> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.characterProfile(id));
  cacheLife("detail");

  try {
    const data = await anilistFetch<unknown>(CHARACTER_PROFILE_QUERY, { id });
    const parsed = parseAniList(characterProfileResponseSchema, data);
    const character = parsed.Character;
    if (!character) return null;

    const { media, ...profile } = character;
    return {
      ...profile,
      appearances: media.edges,
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return null;
    throw error;
  }
}

export async function getStudioProfile(
  id: number,
  params: StudioParams = { sort: "popular", page: 1, all: false },
): Promise<StudioProfile | null> {
  "use cache: remote";
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.studioProfile(id),
    ANIME_CACHE.studioMedia(id, params.sort, params.page, params.all),
  );
  cacheLife("detail");

  try {
    const data = await anilistFetch<unknown>(STUDIO_PROFILE_QUERY, {
      id,
      page: params.page,
      sort: [studioSortToApi(params.sort)],
      isMain: params.all ? undefined : true,
    });
    const parsed = parseAniList(studioProfileResponseSchema, data);
    const studio = parsed.Studio;
    if (!studio) return null;

    const { media, ...profile } = studio;
    return {
      ...profile,
      // Studio.media mixes anime and manga; keep the mixed list so totals and
      // page links describe the rows actually rendered.
      productions: media.edges,
      productionPageInfo: media.pageInfo,
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return null;
    throw error;
  }
}
