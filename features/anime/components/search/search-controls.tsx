"use client";

import { useSearchParams } from "next/navigation";

import { isMediaSearch, parseSearchParams } from "@/features/anime/lib/advanced-search";

import { SearchFilters } from "./search-filters";
import { SearchForm } from "./search-form";
import { SearchTypeTabs } from "./search-type-tabs";

/**
 * Browser-owned search chrome. Reads the URL directly instead of waiting on
 * the server `searchParams` prop, so the field, tabs and facet chips stay
 * mounted and responsive while a result request is in flight.
 */
export function SearchControls() {
  "use memo";
  const searchParams = useSearchParams();
  const raw: Record<string, string> = {};
  searchParams.forEach((value, key) => {
    if (!(key in raw)) raw[key] = value;
  });
  const params = parseSearchParams(raw);

  return (
    <div className="-mx-4 mt-2 sm:-mx-7 lg:-mx-10">
      <div className="header-offset sticky top-14 z-40 bg-background/85 backdrop-blur-2xl">
        <div className="mx-auto flex h-16 w-full max-w-[1760px] items-center px-4 sm:px-7 lg:px-10">
          <SearchForm params={params} />
        </div>
      </div>
      {params.query ? (
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-7 lg:px-10">
          <SearchTypeTabs params={params} />
          {isMediaSearch(params.type) && <SearchFilters params={params} />}
        </div>
      ) : null}
    </div>
  );
}

export function SearchControlsFallback() {
  return (
    <div className="-mx-4 mt-2 sm:-mx-7 lg:-mx-10" aria-hidden="true">
      <div className="header-offset sticky top-14 z-40 bg-background/85 backdrop-blur-2xl">
        <div className="mx-auto flex h-16 w-full max-w-[1760px] items-center px-4 sm:px-7 lg:px-10">
          <div className="shimmer h-11 w-full rounded-[2px]" />
        </div>
      </div>
    </div>
  );
}
