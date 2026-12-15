import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import { RevealSuspense } from "@/components/ui/crossfade";
import { parseAiringOffset } from "@/features/anime/lib/airing";
import { parseCollection } from "@/features/anime/lib/collection-config";
import { parseFilters } from "@/features/anime/lib/parse-filters";

import { MediaGridSkeleton } from "../shared/media-grid";
import { BrowsePageShell } from "./browse-page-shell";
import { CollectionPage } from "./collection-page";
import { SeasonalResults } from "./seasonal-results";

import type { MediaType } from "@/features/anime/types/anime";

export type CollectionSearchParams = Promise<{
  [key: string]: string | string[] | undefined;
}>;

/**
 * Shared route body for the nested `/anime/collections/[collection]` and
 * `/manga/collections/[collection]` routes. The public URLs stay
 * `/{anime|manga}/{collection}` via next.config rewrites; this keeps one
 * collection route instead of twenty-two copied page/layout files.
 */
export async function CollectionRoutePage({
  collection,
  mediaType = "ANIME",
  searchParams,
}: {
  collection: string;
  mediaType?: MediaType;
  searchParams: CollectionSearchParams;
}) {
  const parsed = parseCollection(collection, mediaType);
  if (!parsed) notFound();

  return (
    <BrowsePageShell collection={parsed} mediaType={mediaType}>
      {mediaType === "ANIME" && parsed === "seasonal" ? (
        <SeasonalCollectionPage searchParams={searchParams} />
      ) : (
        <CollectionPage collection={parsed} mediaType={mediaType} searchParams={searchParams} />
      )}
    </BrowsePageShell>
  );
}

function SeasonalCollectionPage({ searchParams }: { searchParams: CollectionSearchParams }) {
  return (
    <RevealSuspense fallback={<MediaGridSkeleton count={20} />}>
      {Promise.all([searchParams, cookies()]).then(([sp, cookieStore]) => {
        // The visitor's timezone decides which quarter they are *in*; resolving
        // it from the server's UTC clock sent them to the wrong season for a
        // day either side of every quarter boundary.
        const cookieOffset = cookieStore.get("tz_offset")?.value;
        return (
          <SeasonalResults
            season={typeof sp["season"] === "string" ? sp["season"] : undefined}
            year={typeof sp["year"] === "string" ? sp["year"] : undefined}
            filters={parseFilters(sp)}
            offsetMinutes={cookieOffset ? parseAiringOffset(cookieOffset) : undefined}
          />
        );
      })}
    </RevealSuspense>
  );
}
