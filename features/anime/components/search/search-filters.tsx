"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { FilterOptionGrid } from "@/features/anime/components/browse/filter-button";
import {
  isMediaSearch,
  searchHref,
  type SearchParamsState,
} from "@/features/anime/lib/advanced-search";
import { getYears } from "@/features/anime/lib/filter-constants";
import { GENRES } from "@/features/anime/lib/genres";

const SCORE_OPTIONS = [
  { value: "60", label: "60+" },
  { value: "70", label: "70+" },
  { value: "80", label: "80+" },
  { value: "90", label: "90+" },
];

const YEAR_OPTIONS = [
  { value: "", label: "Any" },
  ...getYears(40).map((year) => ({ value: String(year), label: String(year) })),
];

const GENRE_OPTIONS = [
  { value: "", label: "Any" },
  ...GENRES.map((genre) => ({ value: genre, label: genre })),
];

/**
 * Instant facet chips (same flat subhead + grid language as the collection
 * sidebar's Refine group): every pick replaces the URL in a transition —
 * no Apply round-trip.
 */
export function SearchFilters({ params }: { params: SearchParamsState }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  if (!isMediaSearch(params.type)) return null;

  const hasFilters = params.year !== undefined || params.score !== undefined || params.genre;
  const navigate = (patch: Partial<SearchParamsState>) => {
    startTransition(() => {
      router.replace(searchHref({ ...params, ...patch, page: 1 }), { scroll: false });
    });
  };

  return (
    <div
      data-pending={isPending ? "" : undefined}
      className="mt-6 transition-opacity data-[pending]:opacity-50"
    >
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <p className="mb-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
            Genre
          </p>
          <FilterOptionGrid
            options={GENRE_OPTIONS}
            selected={params.genre ? [params.genre] : []}
            onToggle={(value) => navigate({ genre: value || undefined })}
            scroll
            disabled={isPending}
          />
        </div>
        <div>
          <p className="mb-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
            Year
          </p>
          <FilterOptionGrid
            options={YEAR_OPTIONS}
            selected={params.year !== undefined ? [String(params.year)] : []}
            onToggle={(value) => navigate({ year: value ? Number(value) : undefined })}
            scroll
            disabled={isPending}
          />
        </div>
        <div>
          <p className="mb-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
            Score
          </p>
          <FilterOptionGrid
            options={SCORE_OPTIONS}
            selected={params.score !== undefined ? [String(params.score)] : []}
            onToggle={(value) => navigate({ score: value ? Number(value) : undefined })}
            disabled={isPending}
          />
        </div>
      </div>
      {hasFilters && (
        <Link
          href={searchHref({
            ...params,
            year: undefined,
            score: undefined,
            genre: undefined,
            page: 1,
          })}
          className="mt-4 inline-flex min-h-10 items-center font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
        >
          Reset filters
        </Link>
      )}
    </div>
  );
}
