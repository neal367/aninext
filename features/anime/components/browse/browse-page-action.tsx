"use server";

import { io } from "next/cache";
import { cookies } from "next/headers";

import { getBrowseCollection } from "@/features/anime/anime-queries";
import { MediaGrid } from "@/features/anime/components/shared/media-grid";
import { parseAiringOffset } from "@/features/anime/lib/airing";
import { allowReadAction } from "@/features/anime/lib/allow-read-action";
import { resolveBrowseRequest } from "@/features/anime/lib/browse-request";
import { normalizeFilters } from "@/features/anime/lib/filter-core";
import { collectionJsonLd } from "@/features/anime/lib/json-ld";
import { getCurrentSeason } from "@/features/anime/lib/season";

import type { AnimeFilters, BrowseCollection, MediaType } from "@/features/anime/types/anime";
import type { ReactNode } from "react";

export type BrowsePage = {
  node: ReactNode;
  // Only page 1 carries it: the ItemList describes the first screen of results.
  jsonLd?: Record<string, unknown> | null;
  // Only page 1 carries it: the total is a first-screen summary, like jsonLd.
  total?: number | undefined;
  hasMore: boolean;
  hasItems: boolean;
};

// The season is visitor-relative at quarter boundaries. Resolve it from the
// same cookie the airing and seasonal routes use; it is still only part of the
// cache key as a season/year pair, so visitors in the same season share an entry.
async function getRequestSeason() {
  const cookieOffset = (await cookies()).get("tz_offset")?.value;
  return getCurrentSeason(parseAiringOffset(cookieOffset));
}

export async function renderBrowsePage(
  collection: BrowseCollection,
  filters: AnimeFilters,
  page: number,
  perPage: number,
  mediaType: MediaType = "ANIME",
): Promise<BrowsePage> {
  const request = resolveBrowseRequest(collection, page, perPage, mediaType);
  if (!request) throw new Error("Invalid browse collection");

  const safeCollection = request.collection;
  const safePage = request.page;
  const safePerPage = request.perPage;
  const safeMediaType = request.mediaType;
  const safeFilters = normalizeFilters(filters);

  if (!(await allowReadAction())) {
    return { hasMore: false, hasItems: false, node: <MediaGrid items={[]} /> };
  }
  await io();
  const isTop100 = safeCollection === "top100";

  // Top 100 pages like every other collection. The old full-100 snapshot cost
  // ~155 KB in two requests on first paint for a list most visitors never
  // scroll past the first screen of.
  if (isTop100 && safePage * safePerPage > 100) {
    return { hasMore: false, hasItems: false, node: <MediaGrid items={[]} /> };
  }

  const currentSeason =
    safeCollection === "popular" && safeMediaType === "ANIME"
      ? await getRequestSeason()
      : undefined;
  const { items, pageInfo } = await getBrowseCollection(
    safeCollection,
    safeFilters,
    safePage,
    safePerPage,
    currentSeason,
    safeMediaType,
  );
  const visibleItems = isTop100 ? items.slice(0, 100 - (safePage - 1) * safePerPage) : items;
  const canLoadNextPage = !isTop100 || (safePage + 1) * safePerPage <= 100;
  const rankStart =
    safeCollection === "top100" && !safeFilters.search
      ? (safePage - 1) * safePerPage + 1
      : undefined;
  return {
    hasMore: pageInfo.hasNextPage && canLoadNextPage,
    hasItems: visibleItems.length > 0,
    total: safePage === 1 ? pageInfo.total : undefined,
    jsonLd:
      safePage === 1 && visibleItems.length > 0
        ? collectionJsonLd(
            safeCollection,
            visibleItems,
            {
              page: safePage,
              perPage: safePerPage,
            },
            safeMediaType,
          )
        : null,
    node: (
      <MediaGrid
        items={visibleItems}
        rankStart={rankStart}
        firstPage={safePage === 1}
        page={safePage}
      />
    ),
  };
}
