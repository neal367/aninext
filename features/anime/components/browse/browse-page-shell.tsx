import { Suspense } from "react";

import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary, InlineErrorBoundary } from "@/components/ui/error-boundary";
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
          <Suspense fallback={<nav className="h-9" aria-hidden />}>
            <CollectionNav mediaType={mediaType} />
          </Suspense>
        </div>
      </header>

      <Suspense
        fallback={
          <div className="sticky top-14 z-40 -mx-4 bg-background/85 backdrop-blur-2xl sm:-mx-7 lg:-mx-10">
            <div className="mx-auto flex w-full max-w-[1760px] flex-col gap-2 px-4 py-2.5 sm:h-16 sm:flex-row sm:items-center sm:gap-3 sm:px-7 sm:py-0 lg:px-10">
              <div className="min-w-0 flex-1">
                <SearchBarFallback />
              </div>
              <div className="flex items-center gap-2 sm:contents">
                <div className="h-11 w-36 rounded-[2px] border border-border-soft bg-surface-1/40 sm:w-28" />
                <div className="h-11 w-24 shrink-0 rounded-[2px] border border-border-soft bg-surface-1/40" />
              </div>
            </div>
          </div>
        }
      >
        <BrowseToolbar
          mediaType={mediaType}
          filterSlot={
            <Suspense fallback={<FilterPanelFallback />}>
              <InlineErrorBoundary title="Filters unavailable">
                <FilterPanelWithTags collection={collection} mediaType={mediaType} />
              </InlineErrorBoundary>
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
  try {
    const result = await safeRead(() => getTagCollection());
    return "data" in result ? result.data : [];
  } catch {
    // A failed cache read must not take down the whole browse route; tags are
    // an optional facet.
    return [];
  }
}

async function getProviders(): Promise<ExternalLinkSourceOption[]> {
  try {
    const result = await safeRead(() => getExternalLinkSources());
    return "data" in result ? result.data : [];
  } catch {
    return [];
  }
}

async function FilterPanelWithTags({
  collection,
  mediaType,
}: {
  collection: BrowseCollection;
  mediaType: MediaType;
}) {
  let tags: TagOption[] = [];
  let providers: ExternalLinkSourceOption[] = [];
  try {
    [tags, providers] = await Promise.all([getTags(), getProviders()]);
  } catch {
    // Keep the flat genre/format/year facets usable without the optional tag
    // and provider lists.
  }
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
  // single static-cached read shared with the sidebar. A failure only costs
  // the chip label, never the results.
  const providers = filters.provider !== undefined ? await getProviders().catch(() => []) : [];
  const providerLabel = providers.find((p) => p.id === filters.provider)?.site;
  return (
    <>
      <ActiveFilters filters={filters} providerLabel={providerLabel} />
      <ErrorBoundary title="Results failed to load">
        <RevealSuspense fallback={<MediaGridSkeleton count={20} />}>
          <AnimeResults collection={collection} filters={filters} mediaType={mediaType} />
        </RevealSuspense>
      </ErrorBoundary>
    </>
  );
}
