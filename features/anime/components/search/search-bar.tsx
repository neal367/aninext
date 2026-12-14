"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { useDebouncedCallback } from "../../hooks/use-debounced-callback";
import { MAX_SEARCH_CHARS } from "../../lib/filter-limits";
import {
  clearPendingSearchIfCommitted,
  currentSearch,
  forgetSearch,
  rememberSearch,
} from "../../lib/pending-search";

import type { MediaType } from "../../types/anime";

export function SearchBar({ mediaType = "ANIME" }: { mediaType?: MediaType }) {
  "use memo";
  const label = mediaType === "MANGA" ? "manga" : "anime";
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(searchParams.get("search") ?? "");
  // Entity catalogs (studio/character) can't combine with text search.
  const entityActive = searchParams.has("studio") || searchParams.has("character");

  const updateSearch = useCallback(
    (nextValue: string) => {
      const params = new URLSearchParams(currentSearch());
      if (nextValue.trim()) params.set("search", nextValue.trim());
      else params.delete("search");
      const query = params.toString();
      rememberSearch(query);
      router.replace(query ? `?${query}` : "?", { scroll: false });
    },
    [router],
  );
  const debouncedUpdate = useDebouncedCallback(updateSearch, 300);

  useEffect(() => {
    forgetSearch();
  }, [pathname]);

  useEffect(() => {
    setValue(searchParams.get("search") ?? "");
    clearPendingSearchIfCommitted(searchParams);
  }, [searchParams]);

  useEffect(() => {
    return () => debouncedUpdate.cancel();
  }, [debouncedUpdate]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    debouncedUpdate.flush();
  }

  function handleClear() {
    setValue("");
    debouncedUpdate.cancel();
    updateSearch("");
  }

  return (
    <form role="search" aria-label={`Search ${label}`} onSubmit={handleSubmit} className="w-full">
      <div className="group relative flex h-10 items-center border-b border-border-soft transition-colors focus-within:border-signal">
        <SearchIcon
          className="size-3.5 shrink-0 text-muted-foreground transition-colors group-focus-within:text-signal"
          aria-hidden="true"
        />
        <input
          type="search"
          name="search"
          autoComplete="off"
          disabled={entityActive}
          maxLength={MAX_SEARCH_CHARS}
          value={value}
          placeholder={entityActive ? "Search unavailable in catalog mode" : `Search ${label}`}
          className="h-full w-full min-w-0 bg-transparent px-2.5 font-mono text-xs text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
          onChange={(event) => {
            const nextValue = event.target.value;
            setValue(nextValue);
            debouncedUpdate(nextValue);
          }}
          aria-label={`Search ${label}`}
        />
        {value && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            title="Clear search"
            className="flex size-8 shrink-0 items-center justify-center rounded-[2px] text-muted-foreground transition-colors hover:text-foreground focus-ring"
          >
            <XIcon className="size-3.5" />
          </button>
        )}
      </div>
    </form>
  );
}

export function SearchBarFallback() {
  return <div className="h-10 border-b border-border-soft shimmer" />;
}
