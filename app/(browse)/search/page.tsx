import { Suspense } from "react";

import {
  AdvancedSearchResults,
  AdvancedSearchSkeleton,
  SearchFilters,
  SearchTypeTabs,
} from "@/features/anime/components/search/advanced-search";
import {
  SearchEmpty,
  SearchForm,
  SearchResults,
  SearchResultsSkeleton,
} from "@/features/anime/components/search/global-search";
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
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-16 pt-10 sm:px-7 lg:px-10">
      <header>
        <p className="font-mono text-[0.8125rem] uppercase tracking-[0.16em] text-signal">Search</p>
        <h1 className="display mt-2 text-[clamp(2.8rem,7vw,5.4rem)]">Find anything</h1>

        <Suspense fallback={<SearchResultsSkeleton />}>
          {searchParams.then((sp) => {
            const params = parseSearchParams(sp);

            return (
              <>
                <SearchForm query={params.query} type={params.type} />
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
