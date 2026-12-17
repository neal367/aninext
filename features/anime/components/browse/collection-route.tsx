import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";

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
 * Shared route body for the public `/{anime|manga}/{collection}` static routes
 * and the legacy nested `/collections/[collection]` redirect targets. Each
 * public route file is a thin shell around this component so Partial
 * Prefetching can resolve route segments from the filesystem tree; a rewrite
 * from a dynamic route confused prefetch segment resolution and returned 404s.
 */
export function CollectionRoutePage({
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

/** Instant shell fallback while the dynamic collection param resolves. */
export function CollectionRouteSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="shimmer h-14 w-52 rounded-[2px]" />
      <div className="mt-6 flex gap-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="shimmer h-4 w-16 rounded-[2px]" />
        ))}
      </div>
      <div className="mt-10">
        <MediaGridSkeleton count={25} />
      </div>
    </div>
  );
}

function SeasonalCollectionPage({ searchParams }: { searchParams: CollectionSearchParams }) {
  return (
    <Suspense fallback={<MediaGridSkeleton count={25} />}>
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
    </Suspense>
  );
}
