import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { ActiveFilters } from "@/features/anime/components/active-filters";
import { AnimeResults } from "@/features/anime/components/anime-results";
import { CollectionNav } from "@/features/anime/components/collection-nav";
import { FilterSidebar, FilterSidebarSkeleton } from "@/features/anime/components/filter-sidebar";
import { MediaGridSkeleton } from "@/features/anime/components/media-grid";
import {
  MobileFilterDrawer,
  MobileFilterDrawerFallback,
} from "@/features/anime/components/mobile-filter-drawer";
import { SearchBar, SearchBarFallback } from "@/features/anime/components/search-bar";
import { COLLECTIONS } from "@/features/anime/lib/collection-config";
import { GENRES } from "@/features/anime/lib/genres";

import type { AnimeCollection, AnimeFilters } from "@/features/anime/types/anime";

export function BrowsePageShell({
  collection,
  children,
}: {
  collection: AnimeCollection;
  children: React.ReactNode;
}) {
  const config = COLLECTIONS[collection];

  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-10 sm:px-7 sm:pt-14 lg:px-10">
      <header>
        <h1 className="display text-[clamp(2.8rem,8vw,6rem)]">{config.pageHeading}</h1>
        <div className="mt-6 sm:mt-8">
          <Suspense fallback={<nav className="h-9 border-b border-border-soft" aria-hidden />}>
            <CollectionNav />
          </Suspense>
        </div>
      </header>

      <div className="mt-7 flex items-center gap-3 md:hidden">
        <div className="min-w-0 flex-1">
          <Suspense fallback={<SearchBarFallback />}>
            <SearchBar />
          </Suspense>
        </div>
        <Suspense fallback={<MobileFilterDrawerFallback />}>
          <MobileFilterDrawer collection={collection} genres={GENRES} />
        </Suspense>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-10 md:grid-cols-[240px_minmax(0,1fr)] md:gap-10 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-14">
        <aside className="hidden min-w-0 md:block">
          <div className="sticky top-20 max-h-[calc(100vh-6rem)] space-y-5 overflow-x-hidden overflow-y-auto pr-1 scrollbar-thin">
            <Suspense fallback={<SearchBarFallback />}>
              <SearchBar />
            </Suspense>
            <Suspense fallback={<FilterSidebarSkeleton />}>
              <FilterSidebar collection={collection} genres={GENRES} />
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

export function BrowsePageResults({
  collection,
  filters,
}: {
  collection: AnimeCollection;
  filters: AnimeFilters;
}) {
  return (
    <>
      <ActiveFilters filters={filters} />
      <ErrorBoundary title="Results failed to load">
        <Suspense fallback={<MediaGridSkeleton count={20} />}>
          <AnimeResults collection={collection} filters={filters} />
        </Suspense>
      </ErrorBoundary>
    </>
  );
}
