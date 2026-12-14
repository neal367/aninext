import { SearchIcon } from "lucide-react";
import Link from "next/link";

import { Crossfade } from "@/components/ui/crossfade";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getAdvancedSearch } from "@/features/anime/anime-queries";
import {
  isMediaSearch,
  SEARCH_TYPE_TABS,
  searchHref,
  type SearchParamsState,
} from "@/features/anime/lib/advanced-search";
import { safeRead } from "@/features/anime/lib/safe-read";
import { cn } from "@/lib/utils";

import { EmptyState } from "../shared/empty-state";
import { MediaGridSkeleton } from "../shared/media-grid";
import { SectionHeader } from "../shared/section-header";
import {
  Results,
  resultCount,
  StudioResults,
  PeopleResults,
  MediaResults,
  UserResults,
} from "./advanced-results";

import type { AdvancedSearchResult } from "@/features/anime/types/anime";

export function SearchTypeTabs({ params }: { params: SearchParamsState }) {
  return (
    <nav
      aria-label="Search result types"
      className="no-scrollbar mt-5 flex gap-5 overflow-x-auto border-b border-border-soft max-sm:[mask-image:linear-gradient(to_right,black_88%,transparent)]"
    >
      {SEARCH_TYPE_TABS.map((tab) => (
        <Link
          key={tab.value}
          href={searchHref({ ...params, type: tab.value, page: 1 })}
          {...(params.type === tab.value ? { "aria-current": "page" as const } : {})}
          className={cn(
            "relative flex min-h-11 shrink-0 items-center pb-2 font-mono text-[0.75rem] uppercase tracking-[0.14em] transition-colors",
            params.type === tab.value
              ? "text-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {tab.label}
          {params.type === tab.value && (
            <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-signal" />
          )}
        </Link>
      ))}
    </nav>
  );
}

export async function AdvancedSearchResults({ params }: { params: SearchParamsState }) {
  const result = await safeRead(() => getAdvancedSearch(params));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;

  return <AdvancedSearchView params={params} result={result.data} />;
}

function AdvancedSearchView({
  params,
  result,
}: {
  params: SearchParamsState;
  result: AdvancedSearchResult;
}) {
  const label = SEARCH_TYPE_TABS.find((tab) => tab.value === result.type)?.label ?? result.type;
  const count = resultCount(result);

  return (
    <div className="mt-8">
      <SectionHeader title={label} description={count === 0 ? "No results" : `Showing ${count}`} />

      {count === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={SearchIcon}
            title={`No ${label.toLowerCase()} found`}
            description="Try a shorter name, another spelling, or fewer filters."
          />
        </div>
      ) : (
        <Crossfade key={`${result.type}-${params.page}-${params.query}`}>
          <Results result={result} />
        </Crossfade>
      )}

      <SearchPagination params={params} hasNextPage={result.pageInfo.hasNextPage} />
    </div>
  );
}

function SearchPagination({
  params,
  hasNextPage,
}: {
  params: SearchParamsState;
  hasNextPage: boolean;
}) {
  if (params.page <= 1 && !hasNextPage) return null;

  return (
    <nav
      aria-label="Search pages"
      className="mt-10 flex items-center justify-between border-t border-border-soft pt-4 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
    >
      {params.page > 1 ? (
        <Link
          href={searchHref({ ...params, page: params.page - 1 })}
          transitionTypes={["nav-forward"]}
          className="underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
        >
          Previous
        </Link>
      ) : (
        <span />
      )}
      <span>Page {params.page}</span>
      {hasNextPage ? (
        <Link
          href={searchHref({ ...params, page: params.page + 1 })}
          transitionTypes={["nav-forward"]}
          className="underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
        >
          Next
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

export function AdvancedSearchSkeleton() {
  return (
    <div className="mt-8">
      <div className="shimmer mb-6 h-8 w-32 rounded-[2px]" />
      <MediaGridSkeleton count={10} />
    </div>
  );
}
