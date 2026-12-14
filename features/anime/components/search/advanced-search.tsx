import { SearchIcon } from "lucide-react";
import Link from "next/link";

import { SourceErrorPanel } from "@/components/ui/source-error";
import { getAdvancedSearch } from "@/features/anime/anime-queries";
import {
  isMediaSearch,
  SEARCH_TYPE_TABS,
  searchHref,
  type SearchParamsState,
} from "@/features/anime/lib/advanced-search";
import { GENRES } from "@/features/anime/lib/genres";
import { safeRead } from "@/features/anime/lib/safe-read";
import { characterHref, staffHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { EmptyState } from "../shared/empty-state";
import { MediaCard } from "../shared/media-card";
import { MediaGridSkeleton } from "../shared/media-grid";
import { SectionHeader } from "../shared/section-header";
import { SearchPersonRow, SearchStudioRow, SearchUserRow } from "./global-search";

import type {
  AdvancedMediaSearch,
  AdvancedPeopleSearch,
  AdvancedSearchResult,
  AdvancedStudioSearch,
  AdvancedUserSearch,
} from "@/features/anime/types/anime";

const SCORE_OPTIONS = [60, 70, 80, 90] as const;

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

export function SearchFilters({ params }: { params: SearchParamsState }) {
  if (!isMediaSearch(params.type)) return null;

  const hasFilters = params.year !== undefined || params.score !== undefined || params.genre;

  return (
    <form action="/search" method="get" className="mt-5 flex flex-wrap items-end gap-3">
      <input type="hidden" name="q" value={params.query} />
      <input type="hidden" name="type" value={params.type} />
      <FilterSelect label="Genre" name="genre" value={params.genre ?? ""}>
        <option value="">Any</option>
        {GENRES.map((genre) => (
          <option key={genre} value={genre}>
            {genre}
          </option>
        ))}
      </FilterSelect>
      <label className="flex flex-col gap-1">
        <span className="font-mono text-[0.625rem] uppercase tracking-[0.14em] text-muted-foreground">
          Year
        </span>
        <input
          type="number"
          name="year"
          min="1900"
          max="2100"
          defaultValue={params.year ?? ""}
          placeholder="Any"
          className="h-10 w-28 rounded-[2px] border border-border-soft bg-surface-1 px-2 font-mono text-[0.75rem] text-foreground focus-ring"
        />
      </label>
      <FilterSelect label="Score" name="score" value={params.score ? String(params.score) : ""}>
        <option value="">Any</option>
        {SCORE_OPTIONS.map((score) => (
          <option key={score} value={String(score)}>
            {score}+
          </option>
        ))}
      </FilterSelect>
      <button
        type="submit"
        className="inline-flex h-10 items-center rounded-[2px] bg-signal px-4 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-white transition-colors hover:bg-signal/90 focus-ring"
      >
        Apply
      </button>
      {hasFilters && (
        <Link
          href={searchHref({
            ...params,
            year: undefined,
            score: undefined,
            genre: undefined,
            page: 1,
          })}
          className="inline-flex h-10 items-center font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
        >
          Reset
        </Link>
      )}
    </form>
  );
}

function FilterSelect({
  label,
  name,
  value,
  children,
}: {
  label: string;
  name: string;
  value: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-mono text-[0.625rem] uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </span>
      <select
        name={name}
        defaultValue={value}
        className="h-10 min-w-28 rounded-[2px] border border-border-soft bg-surface-1 px-2 font-mono text-[0.75rem] text-foreground focus-ring"
      >
        {children}
      </select>
    </label>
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
        <Results result={result} />
      )}

      <SearchPagination params={params} hasNextPage={result.pageInfo.hasNextPage} />
    </div>
  );
}

function Results({ result }: { result: AdvancedSearchResult }) {
  switch (result.type) {
    case "users":
      return <UserResults result={result} />;
    case "studios":
      return <StudioResults result={result} />;
    case "characters":
    case "staff":
      return <PeopleResults result={result} />;
    case "anime":
    case "manga":
      return <MediaResults result={result} />;
  }
}

function resultCount(result: AdvancedSearchResult): number {
  switch (result.type) {
    case "users":
      return result.users.length;
    case "studios":
      return result.studios.length;
    case "characters":
    case "staff":
      return result.people.length;
    default:
      return result.media.length;
  }
}

function UserResults({ result }: { result: AdvancedUserSearch }) {
  return (
    <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
      {result.users.map((user) => (
        <SearchUserRow key={user.id} user={user} />
      ))}
    </div>
  );
}

function StudioResults({ result }: { result: AdvancedStudioSearch }) {
  return (
    <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
      {result.studios.map((studio) => (
        <SearchStudioRow key={studio.id} studio={studio} />
      ))}
    </div>
  );
}

function PeopleResults({ result }: { result: AdvancedPeopleSearch }) {
  return (
    <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
      {result.people.map((person) => (
        <SearchPersonRow
          key={person.id}
          person={person}
          href={result.type === "characters" ? characterHref(person.id) : staffHref(person.id)}
        />
      ))}
    </div>
  );
}

function MediaResults({ result }: { result: AdvancedMediaSearch }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {result.media.map((media) => (
        <MediaCard key={media.id} media={media} />
      ))}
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
