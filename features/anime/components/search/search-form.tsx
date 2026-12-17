"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";

import { Spinner } from "@/components/ui/spinner";
import { useSearchInput } from "@/features/anime/hooks/use-search-input";
import { searchHref, type SearchParamsState } from "@/features/anime/lib/advanced-search";
import { MAX_SEARCH_CHARS } from "@/features/anime/lib/filter-limits";

/**
 * Global search input with the collection SearchBar contract: local text
 * owns the field while focused or debouncing (URL sync never rolls typed
 * characters back), edits replace the URL in a transition, facets and the
 * active type tab survive because the whole params state rides along.
 */
export function SearchForm({ params }: { params: SearchParamsState }) {
  "use memo";
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const commit = useCallback(
    (query: string) => {
      startTransition(() => {
        router.replace(searchHref({ ...params, query, page: 1 }), { scroll: false });
      });
    },
    [params, router, startTransition],
  );

  const input = useSearchInput({ committed: params.query, commit, delay: 500 });

  return (
    <form
      role="search"
      aria-label="Search AniList"
      className="flex w-full items-center gap-2 sm:gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        input.onSubmit();
      }}
    >
      <label className="relative min-w-0 flex-1">
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="search"
          name="q"
          value={input.value}
          maxLength={MAX_SEARCH_CHARS}
          placeholder="Search anime, manga, people…"
          aria-label="Search anime, manga, characters, staff, studios, and users"
          autoComplete="off"
          className="h-11 w-full rounded-[2px] border border-border-soft bg-surface-1 pl-10 pr-10 font-mono text-[0.875rem] text-foreground placeholder:text-muted-foreground focus-ring [&::-webkit-search-cancel-button]:hidden"
          onFocus={input.onFocus}
          onBlur={input.onBlur}
          onChange={(event) => input.onChange(event.target.value)}
        />
        {input.value && (
          <button
            type="button"
            onClick={input.onClear}
            onMouseDown={(event) => event.preventDefault()}
            aria-label="Clear search"
            title="Clear search"
            className="absolute right-0.5 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-[2px] text-muted-foreground transition-colors hover:text-foreground focus-ring"
          >
            <XIcon className="size-4" />
          </button>
        )}
      </label>
      <button
        type="submit"
        // A mousedown on the button would blur the input and flush the pending
        // debounce as a router.replace in addition to this submit. Keep focus
        // and let onSubmit commit once.
        onMouseDown={(event) => event.preventDefault()}
        className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[2px] bg-signal px-4 font-mono text-[0.8125rem] uppercase tracking-[0.14em] text-signal-foreground transition-colors hover:bg-signal/90 focus-ring disabled:opacity-70 sm:px-5"
        disabled={isPending}
      >
        {isPending ? <Spinner className="size-4" /> : null}
        <span>{isPending ? "Searching" : "Search"}</span>
      </button>
    </form>
  );
}
