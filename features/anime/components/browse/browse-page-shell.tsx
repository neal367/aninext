import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { getExternalLinkSources, getTagCollection } from "@/features/anime/anime-queries";
import { ActiveFilters } from "@/features/anime/components/browse/active-filters";
import { CollectionNav } from "@/features/anime/components/browse/collection-nav";
import { FilterPanel, FilterPanelFallback } from "@/features/anime/components/browse/filter-panel";
import { AnimeResults } from "@/features/anime/components/detail/anime-results";
import { SearchBarFallback } from "@/features/anime/components/search/search-bar";
import { MediaGridSkeleton } from "@/features/anime/components/shared/media-grid";
import { getCollectionDisplayConfig } from "@/features/anime/lib/collection-config";
import { GENRES } from "@/features/anime/lib/genres";
import { safeRead } from "@/features/anime/lib/safe-read";

import { BrowseToolbar } from "./browse-toolbar";

import type {
  AnimeFilters,
  BrowseCollection,
  ExternalLinkSourceOption,
  MediaType,
  TagOption,
} from "@/features/anime/types/anime";

export function BrowsePageShell({
  collection,
  mediaType = "ANIME",
  children,
}: {
  collection: BrowseCollection;
  mediaType?: MediaType;
  children: React.ReactNode;
}) {
  const config = getCollectionDisplayConfig(collection, mediaType);

  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <header>
        <h1 className="display text-[clamp(2.4rem,6vw,4rem)]">{config.pageHeading}</h1>
        <div className="mt-5 sm:mt-6">
          <Suspense fallback={<nav className="h-9 border-b border-border-soft" aria-hidden />}>
            <CollectionNav mediaType={mediaType} />
          </Suspense>
        </div>
      </header>

      <Suspense
        fallback={
          <div className="sticky top-14 z-40 -mx-4 border-b border-border-soft bg-background/85 backdrop-blur-2xl sm:-mx-7 lg:-mx-10">
            <div className="mx-auto flex h-16 w-full max-w-[1760px] items-center px-4 sm:px-7 lg:px-10">
              <SearchBarFallback />
            </div>
          </div>
        }
      >
        <BrowseToolbar
          mediaType={mediaType}
          filterSlot={
            <Suspense fallback={<FilterPanelFallback />}>
              <FilterPanelWithTags collection={collection} mediaType={mediaType} />
            </Suspense>
          }
        />
      </Suspense>

      <div className="mt-8 min-w-0">
        <PageTransition>{children}</PageTransition>
      </div>
    </div>
  );
}

async function getTags(): Promise<TagOption[]> {
  const result = await safeRead(() => getTagCollection());
  return "data" in result ? result.data : [];
}

async function getProviders(): Promise<ExternalLinkSourceOption[]> {
  const result = await safeRead(() => getExternalLinkSources());
  return "data" in result ? result.data : [];
}

async function FilterPanelWithTags({
  collection,
  mediaType,
}: {
  collection: BrowseCollection;
  mediaType: MediaType;
}) {
  const [tags, providers] = await Promise.all([getTags(), getProviders()]);
  return (
    <FilterPanel
      collection={collection}
      genres={GENRES}
      tags={tags}
      providers={providers}
      mediaType={mediaType}
    />
  );
}

export async function BrowsePageResults({
  collection,
  filters,
  mediaType = "ANIME",
}: {
  collection: BrowseCollection;
  filters: AnimeFilters;
  mediaType?: MediaType;
}) {
  // Resolve the provider display name for its chip; the source list is a
  // single static-cached read shared with the sidebar.
  const providers = filters.provider !== undefined ? await getProviders() : [];
  const providerLabel = providers.find((p) => p.id === filters.provider)?.site;
  return (
    <>
      <ActiveFilters filters={filters} providerLabel={providerLabel} />
      <ErrorBoundary title="Results failed to load">
        <Suspense fallback={<MediaGridSkeleton count={20} />}>
          <AnimeResults collection={collection} filters={filters} mediaType={mediaType} />
        </Suspense>
      </ErrorBoundary>
    </>
  );
}
