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
import { MediaGridSkeleton } from "@/features/anime/components/shared/media-grid";
import {
  getCollectionIds,
  getCollectionMetadata,
  parseCollection,
} from "@/features/anime/lib/collection-config";
import { parseFilters } from "@/features/anime/lib/parse-filters";

import type { Metadata } from "next";

export function generateStaticParams() {
  return getCollectionIds("MANGA").map((collection) => ({ collection }));
}

export async function generateMetadata({
  params,
}: Pick<PageProps<"/manga/collections/[collection]">, "params">): Promise<Metadata> {
  const { collection } = await params;
  const parsed = parseCollection(collection, "MANGA");
  return parsed ? getCollectionMetadata(parsed, "MANGA") : {};
}

export default function MangaCollectionPage({
  params,
  searchParams,
}: PageProps<"/manga/collections/[collection]">) {
  return (
    <Suspense fallback={<CollectionPageShellSkeleton />}>
      {Promise.all([params, searchParams]).then(([{ collection }, sp]) => {
        const parsed = parseCollection(collection, "MANGA");
        if (!parsed) notFound();
        return (
          <CollectionPageShell
            collection={parsed}
            mediaType="MANGA"
            toolbar={
              <ErrorBoundary title="Browse controls failed to load">
                <Suspense fallback={<BrowseToolbarSkeleton />}>
                  <CollectionToolbar collection={parsed} mediaType="MANGA" />
                </Suspense>
              </ErrorBoundary>
            }
            results={
              <ErrorBoundary title="Results failed to load">
                <Suspense fallback={<MediaGridSkeleton count={25} />}>
                  <BrowsePageResults
                    collection={parsed}
                    mediaType="MANGA"
                    filters={parseFilters(sp)}
                  />
                </Suspense>
              </ErrorBoundary>
            }
          />
        );
      })}
    </Suspense>
  );
}
