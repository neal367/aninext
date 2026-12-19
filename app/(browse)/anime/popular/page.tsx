import { Suspense } from "react";

import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  BrowsePageResults,
  CollectionPageShell,
  CollectionToolbar,
} from "@/features/anime/components/browse/browse-page-shell";
import { BrowseToolbarSkeleton } from "@/features/anime/components/browse/browse-toolbar";
import { MediaGridSkeleton } from "@/features/anime/components/shared/media-grid";
import { getCollectionMetadata } from "@/features/anime/lib/collection-config";
import { parseFilters } from "@/features/anime/lib/parse-filters";

import type { Metadata } from "next";

export const metadata: Metadata = getCollectionMetadata("popular", "ANIME");

export default function AnimePopularPage({ searchParams }: PageProps<"/anime/popular">) {
  return (
    <CollectionPageShell
      collection="popular"
      mediaType="ANIME"
      toolbar={
        <ErrorBoundary title="Browse controls failed to load">
          <Suspense fallback={<BrowseToolbarSkeleton />}>
            <CollectionToolbar collection="popular" mediaType="ANIME" />
          </Suspense>
        </ErrorBoundary>
      }
      results={
        <ErrorBoundary title="Results failed to load">
          <Suspense fallback={<MediaGridSkeleton count={25} />}>
            {searchParams.then((sp) => (
              <BrowsePageResults
                collection="popular"
                mediaType="ANIME"
                filters={parseFilters(sp)}
              />
            ))}
          </Suspense>
        </ErrorBoundary>
      }
    />
  );
}
