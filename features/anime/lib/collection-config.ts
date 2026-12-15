import type {
  AnimeCollection,
  BrowseCollection,
  MangaCollection,
  MediaSeason,
  MediaSort,
  MediaStatus,
  MediaType,
} from "@/features/anime/types/anime";
import type { Metadata } from "next";

interface CollectionConfig {
  title: string;
  heading: string;
  description: string;
  pageHeading: string;
  pageDescription: string;
  navLabel: string;
  sort: MediaSort[];
  status?: MediaStatus;
  season?: MediaSeason;
  seasonYear?: number;
  cacheLife: "trending" | "home" | "static";
}

export const COLLECTIONS: Record<AnimeCollection, CollectionConfig> = {
  trending: {
    title: "Trending",
    heading: "Trending",
    description: "What anime is trending right now.",
    pageHeading: "Trending",
    pageDescription: "The titles people are watching right now.",
    navLabel: "Trending",
    sort: ["TRENDING_DESC"],
    cacheLife: "trending",
  },
  popular: {
    title: "Popular this season",
    heading: "Popular this season",
    description: "The most watched anime of the current season.",
    pageHeading: "This season",
    pageDescription: "The most watched shows right now.",
    navLabel: "Season",
    sort: ["POPULARITY_DESC"],
    cacheLife: "home",
  },
  top100: {
    title: "Top 100",
    heading: "Top 100",
    description: "The highest-rated anime of all time.",
    pageHeading: "Top 100",
    pageDescription: "The highest-rated anime of all time.",
    navLabel: "Top 100",
    sort: ["SCORE_DESC"],
    cacheLife: "static",
  },
  upcoming: {
    title: "Coming soon",
    heading: "Coming soon",
    description: "The most anticipated unreleased anime.",
    pageHeading: "Coming soon",
    pageDescription: "Not released yet, already on the radar.",
    navLabel: "Upcoming",
    sort: ["POPULARITY_DESC"],
    status: "NOT_YET_RELEASED",
    cacheLife: "home",
  },
  alltimepopular: {
    title: "All time",
    heading: "All time",
    description: "The most popular anime ever made.",
    pageHeading: "All time",
    pageDescription: "The most popular anime ever made.",
    navLabel: "All time",
    sort: ["POPULARITY_DESC"],
    cacheLife: "home",
  },
  seasonal: {
    title: "Seasonal",
    heading: "Seasonal",
    description: "Browse anime by season and year.",
    pageHeading: "Seasonal",
    pageDescription: "Browse by season.",
    navLabel: "Seasonal",
    sort: ["POPULARITY_DESC"],
    cacheLife: "home",
  },
};

const COLLECTION_ORDER: AnimeCollection[] = [
  "trending",
  "popular",
  "top100",
  "upcoming",
  "alltimepopular",
  "seasonal",
];

export const MANGA_COLLECTIONS: Record<MangaCollection, CollectionConfig> = {
  trending: {
    title: "Trending manga",
    heading: "Trending manga",
    description: "What manga is trending right now.",
    pageHeading: "Trending manga",
    pageDescription: "The books people are reading right now.",
    navLabel: "Trending",
    sort: ["TRENDING_DESC"],
    cacheLife: "trending",
  },
  popular: {
    title: "Popular manga",
    heading: "Popular manga",
    description: "The most popular manga of all time.",
    pageHeading: "Popular manga",
    pageDescription: "The most read manga on AniList.",
    navLabel: "Popular",
    sort: ["POPULARITY_DESC"],
    cacheLife: "home",
  },
  top100: {
    title: "Top manga",
    heading: "Top manga",
    description: "The highest-rated manga of all time.",
    pageHeading: "Top manga",
    pageDescription: "The highest-rated manga of all time.",
    navLabel: "Top 100",
    sort: ["SCORE_DESC"],
    cacheLife: "static",
  },
  upcoming: {
    title: "Upcoming manga",
    heading: "Upcoming manga",
    description: "The most anticipated unreleased manga.",
    pageHeading: "Upcoming manga",
    pageDescription: "Not published yet, already on the radar.",
    navLabel: "Upcoming",
    sort: ["POPULARITY_DESC"],
    status: "NOT_YET_RELEASED",
    cacheLife: "home",
  },
  newest: {
    title: "New manga",
    heading: "New manga",
    description: "The newest manga releases.",
    pageHeading: "New manga",
    pageDescription: "The most recently started series.",
    navLabel: "Newest",
    sort: ["START_DATE_DESC"],
    cacheLife: "home",
  },
};

const MANGA_COLLECTION_ORDER: MangaCollection[] = [
  "trending",
  "popular",
  "top100",
  "upcoming",
  "newest",
];

export const COLLECTION_NAV_ITEMS = COLLECTION_ORDER.map((id) => ({
  id,
  label: COLLECTIONS[id].navLabel,
}));

export const MANGA_COLLECTION_NAV_ITEMS = MANGA_COLLECTION_ORDER.map((id) => ({
  id,
  label: MANGA_COLLECTIONS[id].navLabel,
}));

/** Valid collection ids for one media type, in navigation order. */
export function getCollectionIds(mediaType: MediaType = "ANIME"): BrowseCollection[] {
  return mediaType === "MANGA" ? [...MANGA_COLLECTION_ORDER] : [...COLLECTION_ORDER];
}

/** Runtime validation for `/anime/collections/[collection]` style params. */
export function parseCollection(
  value: string | null | undefined,
  mediaType: MediaType = "ANIME",
): BrowseCollection | null {
  if (!value) return null;
  const ids = mediaType === "MANGA" ? MANGA_COLLECTION_ORDER : COLLECTION_ORDER;
  return (ids as readonly string[]).includes(value) ? (value as BrowseCollection) : null;
}

export function getCollectionDisplayConfig(
  collection: BrowseCollection,
  mediaType: MediaType = "ANIME",
): CollectionConfig {
  const config =
    mediaType === "MANGA"
      ? MANGA_COLLECTIONS[collection as MangaCollection]
      : COLLECTIONS[collection as AnimeCollection];
  if (!config) throw new Error(`Unknown ${mediaType.toLowerCase()} collection: ${collection}`);
  return config;
}

export function getCollectionConfig(
  collection: BrowseCollection,
  currentSeason?: { season: MediaSeason; seasonYear: number },
  mediaType: MediaType = "ANIME",
): CollectionConfig {
  const config = getCollectionDisplayConfig(collection, mediaType);
  if (mediaType === "ANIME" && collection === "popular") {
    // The season is a caller-resolved value, deliberately not a default: this
    // function runs inside `"use cache"`, and a default parameter reading the
    // clock would freeze whichever season was current when the entry was
    // created. Only `renderBrowsePage` needs this path, and it resolves the
    // season at the request boundary.
    if (!currentSeason) {
      throw new Error("popular collection requires the request-resolved current season");
    }
    return { ...config, ...currentSeason };
  }
  return config;
}

export function getCollectionMetadata(
  collection: BrowseCollection,
  mediaType: MediaType = "ANIME",
): Metadata {
  const c = getCollectionDisplayConfig(collection, mediaType);
  const base = mediaType === "MANGA" ? "manga" : "anime";
  return {
    title: c.title,
    description: c.description,
    openGraph: {
      title: c.title,
      description: c.description,
      type: "website",
    },
    alternates: { canonical: `/${base}/${collection}` },
  };
}
