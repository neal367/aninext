import { Suspense } from "react";

import { Crossfade, PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  AdvancedSearchResults,
  AdvancedSearchSkeleton,
} from "@/features/anime/components/search/advanced-search";
import {
  SearchEmpty,
  SearchResults,
  SearchResultsSkeleton,
} from "@/features/anime/components/search/global-search";
import {
  SearchControls,
  SearchControlsFallback,
} from "@/features/anime/components/search/search-controls";
import { parseSearchParams } from "@/features/anime/lib/advanced-search";

import type { Metadata } from "next";

export async function generateMetadata({
  searchParams,
}: Pick<PageProps<"/search">, "searchParams">): Promise<Metadata> {
  const params = parseSearchParams(await searchParams);

  return {
    title: params.query ? `Search: ${params.query}` : "Search",
    description: "Search anime, manga, characters, staff, studios, and users.",
    alternates: { canonical: "/search" },
    robots: { index: false, follow: true },
  };
}

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <PageTransition>
        <header className="pb-4">
          <h1 className="display text-[clamp(2.4rem,6vw,4rem)]">Search</h1>
        </header>

        {/* URL chrome is client-owned so typing and tab switches never unmount it. */}
        <Suspense fallback={<SearchControlsFallback />}>
          <SearchControls />
        </Suspense>

        <ErrorBoundary title="Search failed to load">
          <RevealSuspense fallback={<SearchResultsSkeleton />}>
            {searchParams.then((sp) => {
              const params = parseSearchParams(sp);

              if (!params.query) {
                return <SearchEmpty />;
              }

              const resultKey = [
                params.type,
                params.query,
                params.page,
                params.genre ?? "",
                params.year ?? "",
                params.score ?? "",
                params.format ?? "",
                params.status ?? "",
                params.sort ?? "",
              ].join(":");

              return (
                <Crossfade key={resultKey} name="search-results">
                  {params.type === "all" ? (
                    <SearchResults query={params.query} />
                  ) : (
                    <Suspense fallback={<AdvancedSearchSkeleton />}>
                      <AdvancedSearchResults params={params} />
                    </Suspense>
                  )}
                </Crossfade>
              );
            })}
          </RevealSuspense>
        </ErrorBoundary>
      </PageTransition>
    </div>
  );
}
