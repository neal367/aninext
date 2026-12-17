"use client";

import { ChevronDownIcon, SlidersHorizontalIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { FilterChip, FilterOptionGrid } from "@/features/anime/components/browse/filter-button";
import {
  isMediaSearch,
  SEARCH_SORT_OPTIONS,
  searchHref,
  type SearchParamsState,
} from "@/features/anime/lib/advanced-search";
import {
  FILTER_FORMATS,
  FILTER_STATUSES,
  formatFilterValue,
  getYears,
  MANGA_FILTER_FORMATS,
} from "@/features/anime/lib/filter-constants";
import { GENRES } from "@/features/anime/lib/genres";
import { cn } from "@/lib/utils";

const SCORE_OPTIONS = [
  { value: "", label: "Any" },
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

const ANIME_FORMAT_OPTIONS = [
  { value: "", label: "Any" },
  ...FILTER_FORMATS.map((value) => ({ value, label: formatFilterValue(value) })),
];

const MANGA_FORMAT_OPTIONS = [
  { value: "", label: "Any" },
  ...MANGA_FILTER_FORMATS.map((value) => ({ value, label: formatFilterValue(value) })),
];

const STATUS_OPTIONS = [
  { value: "", label: "Any" },
  ...FILTER_STATUSES.map((value) => ({ value, label: formatFilterValue(value) })),
];

const SORT_LABEL = new Map(SEARCH_SORT_OPTIONS.map(({ value, label }) => [value, label]));

/**
 * Instant facet chips (same flat subhead + grid language as the collection
 * sidebar's Refine group): every pick replaces the URL in a transition —
 * no Apply round-trip.
 */
export function SearchFilters({ params }: { params: SearchParamsState }) {
  "use memo";
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const mediaType = params.type;
  if (!isMediaSearch(mediaType)) return null;

  const formatOptions = mediaType === "manga" ? MANGA_FORMAT_OPTIONS : ANIME_FORMAT_OPTIONS;
  const activeCount =
    Number(Boolean(params.genre)) +
    Number(params.year !== undefined) +
    Number(params.score !== undefined) +
    Number(Boolean(params.format)) +
    Number(Boolean(params.status)) +
    Number(Boolean(params.sort));
  const hasFilters = activeCount > 0;
  const navigate = (patch: Partial<SearchParamsState>) => {
    startTransition(() => {
      router.replace(searchHref({ ...params, ...patch, page: 1 }), { scroll: false });
    });
  };

  return (
    <div
      data-pending={isPending ? "" : undefined}
      className="mt-4 transition-opacity data-[pending]:opacity-50"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          {...(open ? { "aria-controls": "search-filters" } : {})}
          className={cn(
            "inline-flex min-h-10 items-center gap-2 rounded-[2px] border border-border-soft px-3 font-mono text-[0.75rem] uppercase tracking-[0.12em] transition-colors focus-ring",
            open
              ? "bg-surface-1 text-foreground"
              : "text-muted-foreground hover:border-border hover:text-foreground",
          )}
        >
          <SlidersHorizontalIcon aria-hidden="true" className="size-3.5" />
          Filters
          {activeCount > 0 && <span className="text-signal">· {activeCount}</span>}
          <ChevronDownIcon
            aria-hidden="true"
            className={cn("size-3 transition-transform", open && "rotate-180")}
          />
        </button>

        {hasFilters && (
          <div
            role="region"
            aria-label="Active search filters"
            className="flex flex-wrap items-center gap-1.5"
          >
            {params.genre && (
              <FilterChip
                label={params.genre}
                disabled={isPending}
                onRemove={() => navigate({ genre: undefined })}
              />
            )}
            {params.year !== undefined && (
              <FilterChip
                label={String(params.year)}
                disabled={isPending}
                onRemove={() => navigate({ year: undefined })}
              />
            )}
            {params.score !== undefined && (
              <FilterChip
                label={`${params.score}+`}
                disabled={isPending}
                onRemove={() => navigate({ score: undefined })}
              />
            )}
            {params.format && (
              <FilterChip
                label={formatFilterValue(params.format)}
                disabled={isPending}
                onRemove={() => navigate({ format: undefined })}
              />
            )}
            {params.status && (
              <FilterChip
                label={formatFilterValue(params.status)}
                disabled={isPending}
                onRemove={() => navigate({ status: undefined })}
              />
            )}
            {params.sort && (
              <FilterChip
                label={SORT_LABEL.get(params.sort) ?? params.sort}
                disabled={isPending}
                onRemove={() => navigate({ sort: undefined })}
              />
            )}
            <Link
              href={searchHref({
                ...params,
                year: undefined,
                score: undefined,
                genre: undefined,
                format: undefined,
                status: undefined,
                sort: undefined,
                page: 1,
              })}
              onClick={() => setOpen(false)}
              className="ml-1 inline-flex min-h-9 items-center rounded-[2px] px-1 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
            >
              Clear
            </Link>
          </div>
        )}
      </div>

      {open && (
        <div
          id="search-filters"
          className="mt-5 grid gap-x-8 gap-y-5 rounded-[2px] border border-border-soft bg-surface-1/30 p-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <div>
            <p className="mb-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
              Genre
            </p>
            <FilterOptionGrid
              options={GENRE_OPTIONS}
              selected={params.genre ? [params.genre] : []}
              onToggle={(value) =>
                navigate({ genre: value && value !== params.genre ? value : undefined })
              }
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
              onToggle={(value) =>
                navigate({
                  year: value && Number(value) !== params.year ? Number(value) : undefined,
                })
              }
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
              onToggle={(value) =>
                navigate({
                  score: value && Number(value) !== params.score ? Number(value) : undefined,
                })
              }
              disabled={isPending}
            />
          </div>
          <div>
            <p className="mb-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
              Format
            </p>
            <FilterOptionGrid
              options={formatOptions}
              selected={params.format ? [params.format] : []}
              onToggle={(value) =>
                navigate({
                  format:
                    value && value !== params.format
                      ? (value as SearchParamsState["format"])
                      : undefined,
                })
              }
              disabled={isPending}
            />
          </div>
          <div>
            <p className="mb-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
              Status
            </p>
            <FilterOptionGrid
              options={STATUS_OPTIONS}
              selected={params.status ? [params.status] : []}
              onToggle={(value) =>
                navigate({
                  status:
                    value && value !== params.status
                      ? (value as SearchParamsState["status"])
                      : undefined,
                })
              }
              disabled={isPending}
            />
          </div>
          <div>
            <p className="mb-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
              Sort
            </p>
            <FilterOptionGrid
              options={SEARCH_SORT_OPTIONS}
              selected={params.sort ? [params.sort] : []}
              onToggle={(value) =>
                navigate({
                  sort:
                    value && value !== params.sort
                      ? (value as SearchParamsState["sort"])
                      : undefined,
                })
              }
              disabled={isPending}
            />
          </div>
        </div>
      )}
    </div>
  );
}
