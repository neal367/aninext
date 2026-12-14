import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { getExternalLinkSources, getTagCollection } from "@/features/anime/anime-queries";
import { ActiveFilters } from "@/features/anime/components/browse/active-filters";
import { CollectionNav } from "@/features/anime/components/browse/collection-nav";
import {
  FilterSidebar,
  FilterSidebarSkeleton,
} from "@/features/anime/components/browse/filter-sidebar";
import {
  MobileFilterDrawer,
  MobileFilterDrawerFallback,
} from "@/features/anime/components/browse/mobile-filter-drawer";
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
            <span className="md:hidden">
              <Suspense fallback={<MobileFilterDrawerFallback />}>
                <MobileFilterDrawerWithTags collection={collection} mediaType={mediaType} />
              </Suspense>
            </span>
          }
        />
      </Suspense>

      <div className="mt-8 grid grid-cols-1 gap-10 md:grid-cols-[240px_minmax(0,1fr)] md:gap-10 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-14">
        <aside className="hidden min-w-0 md:block">
          <div className="sticky top-[8.5rem] max-h-[calc(100vh-9.5rem)] overflow-x-hidden overflow-y-auto pr-1 scrollbar-thin">
            <Suspense fallback={<FilterSidebarSkeleton />}>
              <FilterSidebarWithTags collection={collection} mediaType={mediaType} />
            </Suspense>
          </div>
        </aside>

        <div className="min-w-0">
          <PageTransition>{children}</PageTransition>
        </div>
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

async function FilterSidebarWithTags({
  collection,
  mediaType,
}: {
  collection: BrowseCollection;
  mediaType: MediaType;
}) {
  const [tags, providers] = await Promise.all([getTags(), getProviders()]);
  return (
    <FilterSidebar
      collection={collection}
      genres={GENRES}
      tags={tags}
      providers={providers}
      mediaType={mediaType}
    />
  );
}

async function MobileFilterDrawerWithTags({
  collection,
  mediaType,
}: {
  collection: BrowseCollection;
  mediaType: MediaType;
}) {
  const [tags, providers] = await Promise.all([getTags(), getProviders()]);
  return (
    <MobileFilterDrawer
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
