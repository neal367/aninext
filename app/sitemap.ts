import { getSitemapIdLists } from "@/features/anime/anime-queries";
import { COLLECTIONS, MANGA_COLLECTIONS } from "@/features/anime/lib/collection-config";
import { FILTER_DECADES } from "@/features/anime/lib/filter-core";
import { GENRES } from "@/features/anime/lib/genres";
import { COUNTRY_LANDINGS, FORMAT_LANDINGS, SOURCE_LANDINGS } from "@/features/anime/lib/landings";
import { getTitle } from "@/features/anime/lib/media-helpers";
import { animeHref, mangaHref } from "@/lib/routes";
import { SITE_URL } from "@/lib/site";

import type { MetadataRoute } from "next";

// No `new Date()` here: it turned the route dynamic, so every crawler hit
// rendered it. Everything below comes from cached queries, so the sitemap is
// still static output.
const BASE = SITE_URL;

// One file holds 50k URLs, but crawling budget is the real limit: a few hundred
// of the pages people actually land on beats thousands of unseen ones.
const DETAIL_LIMIT = 300;
const MANGA_DETAIL_LIMIT = 150;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: BASE, changeFrequency: "hourly", priority: 1 },
    { url: `${BASE}/airing`, changeFrequency: "hourly", priority: 0.8 },
    { url: `${BASE}/character/top`, changeFrequency: "daily", priority: 0.7 },
    { url: `${BASE}/staff/top`, changeFrequency: "daily", priority: 0.7 },
    { url: `${BASE}/studio/top`, changeFrequency: "daily", priority: 0.7 },
    { url: `${BASE}/activity`, changeFrequency: "hourly", priority: 0.6 },
    { url: `${BASE}/threads`, changeFrequency: "daily", priority: 0.6 },
  ];

  const collectionRoutes: MetadataRoute.Sitemap = Object.keys(COLLECTIONS).map((collection) => ({
    url: `${BASE}/anime/${collection}`,
    changeFrequency: "daily",
    priority: 0.7,
  }));

  const mangaCollectionRoutes: MetadataRoute.Sitemap = Object.keys(MANGA_COLLECTIONS).map(
    (collection) => ({
      url: `${BASE}/manga/${collection}`,
      changeFrequency: "daily",
      priority: 0.7,
    }),
  );

  const genreRoutes: MetadataRoute.Sitemap = GENRES.map((genre) => ({
    url: `${BASE}/genre/${encodeURIComponent(genre)}`,
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  let detailRoutes: MetadataRoute.Sitemap = [];
  let mangaDetailRoutes: MetadataRoute.Sitemap = [];
  try {
    // Highest rated, most popular, trending and upcoming — the sets that cover
    // most search demand for a title page. One cached batched read serves both
    // media types, so a crawl does not burst the 30 req/min origin budget.
    const lists = await getSitemapIdLists();
    detailRoutes = lists.anime.slice(0, DETAIL_LIMIT).map(({ id, title }) => ({
      url: `${BASE}${animeHref(id, getTitle(title))}`,
      changeFrequency: "weekly",
      priority: 0.6,
    }));
    mangaDetailRoutes = lists.manga.slice(0, MANGA_DETAIL_LIMIT).map(({ id, title }) => ({
      url: `${BASE}${mangaHref(id, getTitle(title))}`,
      changeFrequency: "weekly",
      priority: 0.6,
    }));
  } catch {
    // A build-time outage must not fail the build or ship an empty sitemap:
    // fall back to the routes that need no data.
  }

  const landingRoutes: MetadataRoute.Sitemap = [
    ...COUNTRY_LANDINGS.map((def) => ({
      url: `${BASE}/country/${def.param}`,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...FORMAT_LANDINGS.map((def) => ({
      url: `${BASE}/format/${def.param}`,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...SOURCE_LANDINGS.map((def) => ({
      url: `${BASE}/source/${def.param}`,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...FILTER_DECADES.map((decade) => ({
      url: `${BASE}/decade/${decade}`,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];

  return [
    ...staticRoutes,
    ...collectionRoutes,
    ...mangaCollectionRoutes,
    ...genreRoutes,
    ...landingRoutes,
    ...detailRoutes,
    ...mangaDetailRoutes,
  ];
}
