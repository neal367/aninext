import { Suspense } from "react";

import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  CollectionPageShell,
  CollectionToolbar,
} from "@/features/anime/components/browse/browse-page-shell";
import { BrowseToolbarSkeleton } from "@/features/anime/components/browse/browse-toolbar";
import { SeasonalCollectionSection } from "@/features/anime/components/browse/seasonal-results";
import { MediaGridSkeleton } from "@/features/anime/components/shared/media-grid";
import { getCollectionMetadata } from "@/features/anime/lib/collection-config";
import { parseFilters } from "@/features/anime/lib/parse-filters";

import type { Metadata } from "next";

export const metadata: Metadata = getCollectionMetadata("seasonal", "ANIME");

export default function AnimeSeasonalPage({ searchParams }: PageProps<"/anime/seasonal">) {
  return (
    <CollectionPageShell
      collection="seasonal"
      mediaType="ANIME"
      toolbar={
        <ErrorBoundary title="Browse controls failed to load">
          <Suspense fallback={<BrowseToolbarSkeleton />}>
            <CollectionToolbar collection="seasonal" mediaType="ANIME" />
          </Suspense>
        </ErrorBoundary>
      }
      results={
        <ErrorBoundary title="Results failed to load">
          <Suspense fallback={<MediaGridSkeleton count={25} />}>
            {searchParams.then((sp) => (
              <SeasonalCollectionSection
                season={typeof sp["season"] === "string" ? sp["season"] : undefined}
                year={typeof sp["year"] === "string" ? sp["year"] : undefined}
                filters={parseFilters(sp)}
              />
            ))}
          </Suspense>
        </ErrorBoundary>
      }
    />
  );
}
