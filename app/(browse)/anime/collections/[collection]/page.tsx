import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  BrowsePageResults,
  CollectionPageShell,
  CollectionPageShellSkeleton,
  CollectionToolbar,
} from "@/features/anime/components/browse/browse-page-shell";
import { BrowseToolbarSkeleton } from "@/features/anime/components/browse/browse-toolbar";
import { SeasonalCollectionSection } from "@/features/anime/components/browse/seasonal-results";
import { MediaGridSkeleton } from "@/features/anime/components/shared/media-grid";
import {
  getCollectionIds,
  getCollectionMetadata,
  parseCollection,
} from "@/features/anime/lib/collection-config";
import { parseFilters } from "@/features/anime/lib/parse-filters";

import type { Metadata } from "next";

export function generateStaticParams() {
  return getCollectionIds("ANIME").map((collection) => ({ collection }));
}

export async function generateMetadata({
  params,
}: Pick<PageProps<"/anime/collections/[collection]">, "params">): Promise<Metadata> {
  const { collection } = await params;
  const parsed = parseCollection(collection, "ANIME");
  return parsed ? getCollectionMetadata(parsed, "ANIME") : {};
}

export default function AnimeCollectionPage({
  params,
  searchParams,
}: PageProps<"/anime/collections/[collection]">) {
  return (
    <Suspense fallback={<CollectionPageShellSkeleton />}>
      {Promise.all([params, searchParams]).then(([{ collection }, sp]) => {
        const parsed = parseCollection(collection, "ANIME");
        if (!parsed) notFound();
        const filters = parseFilters(sp);
        return (
          <CollectionPageShell
            collection={parsed}
            mediaType="ANIME"
            toolbar={
              <ErrorBoundary title="Browse controls failed to load">
                <Suspense fallback={<BrowseToolbarSkeleton />}>
                  <CollectionToolbar collection={parsed} mediaType="ANIME" />
                </Suspense>
              </ErrorBoundary>
            }
            results={
              <ErrorBoundary title="Results failed to load">
                <Suspense fallback={<MediaGridSkeleton count={25} />}>
                  {parsed === "seasonal" ? (
                    <SeasonalCollectionSection
                      season={typeof sp["season"] === "string" ? sp["season"] : undefined}
                      year={typeof sp["year"] === "string" ? sp["year"] : undefined}
                      filters={filters}
                    />
                  ) : (
                    <BrowsePageResults collection={parsed} mediaType="ANIME" filters={filters} />
                  )}
                </Suspense>
              </ErrorBoundary>
            }
          />
        );
      })}
    </Suspense>
  );
}
