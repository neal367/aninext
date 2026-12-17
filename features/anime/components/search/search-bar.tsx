"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";

import { usePendingSearchSync } from "../../hooks/use-pending-search";
import { useSearchInput } from "../../hooks/use-search-input";
import { MAX_SEARCH_CHARS } from "../../lib/filter-limits";
import { currentSearch, rememberSearch } from "../../lib/pending-search";

import type { MediaType } from "../../types/anime";

export function SearchBar({ mediaType = "ANIME" }: { mediaType?: MediaType }) {
  "use memo";
  const label = mediaType === "MANGA" ? "manga" : "anime";
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const committed = searchParams.get("search") ?? "";
  // Entity catalogs (studio/character) can't combine with text search.
  const entityActive = searchParams.has("studio") || searchParams.has("character");

  const commit = useCallback(
    (nextQuery: string) => {
      const params = new URLSearchParams(currentSearch());
      if (nextQuery) params.set("search", nextQuery);
      else params.delete("search");
      const query = params.toString();
      rememberSearch(query);
      startTransition(() => {
        router.replace(query ? `?${query}` : "?", { scroll: false });
      });
    },
    [router, startTransition],
  );

  const input = useSearchInput({ committed, commit, delay: 450 });
  // Query state is scoped to one collection. Never carry a pending filter from
  // /anime/trending into /anime/popular after a full route change.
  usePendingSearchSync(input.resetIssued);

  return (
    <form
      role="search"
      aria-label={`Search ${label}`}
      onSubmit={(event) => {
        event.preventDefault();
        input.onSubmit();
      }}
      className="w-full"
    >
      <div className="group relative flex h-11 items-center rounded-[2px] bg-surface-1/40 px-2.5 transition-colors focus-within:bg-surface-1 focus-within:ring-1 focus-within:ring-signal/60">
        <SearchIcon
          className="size-4 shrink-0 text-muted-foreground transition-colors group-focus-within:text-signal"
          aria-hidden="true"
        />
        <input
          type="search"
          name="search"
          autoComplete="off"
          disabled={entityActive}
          maxLength={MAX_SEARCH_CHARS}
          value={input.value}
          placeholder={entityActive ? "Search unavailable in catalog mode" : `Search ${label}`}
          className="h-full w-full min-w-0 bg-transparent px-2 font-mono text-sm text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
          onFocus={input.onFocus}
          onBlur={input.onBlur}
          onChange={(event) => input.onChange(event.target.value)}
          aria-label={`Search ${label}`}
        />
        {input.value && (
          <button
            type="button"
            onClick={input.onClear}
            // Keep focus in the input: blurring first would flush the pending
            // debounced query as a second router.replace right before the clear.
            onMouseDown={(event) => event.preventDefault()}
            aria-label="Clear search"
            title="Clear search"
            className="flex size-9 shrink-0 items-center justify-center rounded-[2px] text-muted-foreground transition-colors hover:text-foreground focus-ring"
          >
            <XIcon className="size-4" />
          </button>
        )}
      </div>
    </form>
  );
}

export function SearchBarFallback() {
  return <div className="h-11 rounded-[2px] shimmer" />;
}
