import { cookies } from "next/headers";

import { RevealSuspense } from "@/components/ui/crossfade";
import { SeasonalResults } from "@/features/anime/components/browse/seasonal-results";
import { MediaGridSkeleton } from "@/features/anime/components/shared/media-grid";
import { parseAiringOffset } from "@/features/anime/lib/airing";
import { getCollectionMetadata } from "@/features/anime/lib/collection-config";
import { parseFilters } from "@/features/anime/lib/parse-filters";

import type { Metadata } from "next";

export function generateMetadata(): Metadata {
  return getCollectionMetadata("seasonal");
}

export default function SeasonalPage({ searchParams }: PageProps<"/anime/seasonal">) {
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
