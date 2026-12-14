import { Suspense } from "react";

import {
  AdvancedSearchResults,
  AdvancedSearchSkeleton,
  SearchTypeTabs,
} from "@/features/anime/components/search/advanced-search";
import {
  SearchEmpty,
  SearchResults,
  SearchResultsSkeleton,
} from "@/features/anime/components/search/global-search";
import { SearchFilters } from "@/features/anime/components/search/search-filters";
import { SearchForm } from "@/features/anime/components/search/search-form";
import { isMediaSearch, parseSearchParams } from "@/features/anime/lib/advanced-search";

import type { Metadata } from "next";

export async function generateMetadata({
  searchParams,
}: Pick<PageProps<"/search">, "searchParams">): Promise<Metadata> {
  const params = parseSearchParams(await searchParams);

  return {
    title: params.query ? `Search: ${params.query}` : "Search",
    description: "Search anime, manga, characters, staff, and studios.",
    alternates: { canonical: "/search" },
    robots: { index: false, follow: true },
  };
}

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <header>
        <p className="font-mono text-[0.8125rem] uppercase tracking-[0.16em] text-signal">Search</p>
        <h1 className="display mt-2 text-[clamp(2.4rem,6vw,4rem)]">Find anything</h1>

        <Suspense fallback={<SearchResultsSkeleton />}>
          {searchParams.then((sp) => {
            const params = parseSearchParams(sp);

            return (
              <>
                <div className="sticky top-14 z-40 -mx-4 mt-6 border-b border-border-soft bg-background/85 backdrop-blur-2xl sm:-mx-7 lg:-mx-10">
                  <div className="mx-auto flex h-16 w-full max-w-[1400px] items-center px-4 sm:px-7 lg:px-10">
                    <SearchForm params={params} />
                  </div>
                </div>
                {params.query ? (
                  <>
                    <SearchTypeTabs params={params} />
                    {isMediaSearch(params.type) && <SearchFilters params={params} />}
                    <Suspense fallback={<AdvancedSearchSkeleton />}>
                      {params.type === "all" ? (
                        <SearchResults query={params.query} />
                      ) : (
                        <AdvancedSearchResults params={params} />
                      )}
                    </Suspense>
                  </>
                ) : (
                  <SearchEmpty />
                )}
              </>
            );
          })}
        </Suspense>
      </header>
    </div>
  );
}
