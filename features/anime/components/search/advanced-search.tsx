import { SearchIcon } from "lucide-react";
import Link from "next/link";

import { SourceErrorPanel } from "@/components/ui/source-error";
import { getAdvancedSearch } from "@/features/anime/anime-queries";
import {
  SEARCH_TYPE_TABS,
  searchHref,
  type SearchParamsState,
} from "@/features/anime/lib/advanced-search";
import { safeRead } from "@/features/anime/lib/safe-read";

import { EmptyActionLink, EmptyState } from "../shared/empty-state";
import { MediaGridSkeleton } from "../shared/media-grid";
import { SectionHeader } from "../shared/section-header";
import { Results, resultCount } from "./advanced-results";

import type { AdvancedSearchResult } from "@/features/anime/types/anime";

export async function AdvancedSearchResults({ state }: { state: SearchParamsState }) {
  const result = await safeRead(() => getAdvancedSearch(state));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;

  return <AdvancedSearchView state={state} result={result.data} />;
}

function AdvancedSearchView({
  state,
  result,
}: {
  state: SearchParamsState;
  result: AdvancedSearchResult;
}) {
  const label = SEARCH_TYPE_TABS.find((tab) => tab.value === result.type)?.label ?? result.type;
  const count = resultCount(result);
  const hasFilters = Boolean(
    state.genre ||
    state.year !== undefined ||
    state.score !== undefined ||
    state.format ||
    state.status ||
    state.sort,
  );
  const clearFiltersHref = searchHref({
    ...state,
    genre: undefined,
    year: undefined,
    score: undefined,
    format: undefined,
    status: undefined,
    sort: undefined,
    page: 1,
  });
  const allTypesHref = searchHref({ query: state.query, type: "all", page: 1 });

  return (
    <div className="mt-8">
      <SectionHeader title={label} description={count === 0 ? "No results" : `Showing ${count}`} />

      {count === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={SearchIcon}
            title={`No ${label.toLowerCase()} found`}
            description="Try a shorter name, another spelling, or fewer filters."
            action={
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                {hasFilters && (
                  <EmptyActionLink href={clearFiltersHref}>Clear filters</EmptyActionLink>
                )}
                <EmptyActionLink href={allTypesHref}>Search all types</EmptyActionLink>
              </div>
            }
          />
        </div>
      ) : (
        <Results result={result} />
      )}

      <SearchPagination state={state} hasNextPage={result.pageInfo.hasNextPage} />
    </div>
  );
}

function SearchPagination({
  state,
  hasNextPage,
}: {
  state: SearchParamsState;
  hasNextPage: boolean;
}) {
  if (state.page <= 1 && !hasNextPage) return null;

  return (
    <nav
      aria-label="Search pages"
      className="mt-8 flex items-center justify-between pt-4 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
    >
      {state.page > 1 ? (
        <Link
          href={searchHref({ ...state, page: state.page - 1 })}
          transitionTypes={["nav-back"]}
          className="inline-flex min-h-9 items-center underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring"
        >
          Previous
        </Link>
      ) : (
        <span />
      )}
      <span>Page {state.page}</span>
      {hasNextPage ? (
        <Link
          href={searchHref({ ...state, page: state.page + 1 })}
          transitionTypes={["nav-forward"]}
          className="inline-flex min-h-9 items-center underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring"
        >
          Next
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

export function AdvancedSearchSkeleton({
  type = "anime",
}: {
  type?: SearchParamsState["type"] | undefined;
}) {
  const isMedia = type === "anime" || type === "manga";
  return (
    <div className="mt-8">
      <div className="shimmer mb-6 h-8 w-32 rounded-[2px]" />
      {isMedia ? (
        <MediaGridSkeleton count={25} />
      ) : (
        <div className="grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2">
          {Array.from({ length: 12 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 py-3">
              <div className="shimmer size-11 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="shimmer h-3.5 w-3/5 rounded-[2px]" />
                <div className="shimmer h-2.5 w-1/3 rounded-[2px]" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
