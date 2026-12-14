"use client";

import { SearchIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { useDebouncedCallback } from "@/features/anime/hooks/use-debounced-callback";
import { searchHref, type SearchParamsState } from "@/features/anime/lib/advanced-search";
import { MAX_SEARCH_CHARS } from "@/features/anime/lib/filter-limits";

/**
 * Global search input with the collection SearchBar contract: local text
 * owns the field while focused or debouncing (URL sync never rolls typed
 * characters back), edits replace the URL in a transition, facets and the
 * active type tab survive because the whole params state rides along.
 */
export function SearchForm({ params }: { params: SearchParamsState }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [value, setValue] = useState(params.query);
  const focusedRef = useRef(false);
  const pendingRef = useRef(false);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const commit = (next: string) => {
    pendingRef.current = false;
    const base = paramsRef.current;
    startTransition(() => {
      router.replace(searchHref({ ...base, query: next.trim(), page: 1 }), { scroll: false });
    });
  };
  const debounced = useDebouncedCallback(commit, 400);

  useEffect(() => {
    if (!focusedRef.current && !pendingRef.current) setValue(params.query);
  }, [params.query]);

  useEffect(
    () => () => {
      debounced.cancel();
    },
    [debounced],
  );

  return (
    <form
      role="search"
      aria-label="Search AniList"
      className="flex w-full items-center gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        debounced.flush();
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
          value={value}
          maxLength={MAX_SEARCH_CHARS}
          placeholder="Search anime, manga, characters, staff, studios, users"
          aria-label="Search anime, manga, characters, staff, studios, and users"
          autoComplete="off"
          className="h-11 w-full rounded-[2px] border border-border-soft bg-surface-1 pl-10 pr-3 font-mono text-[0.875rem] text-foreground placeholder:text-muted-foreground focus-ring [&::-webkit-search-cancel-button]:hidden"
          onFocus={() => {
            focusedRef.current = true;
          }}
          onBlur={() => {
            focusedRef.current = false;
            debounced.flush();
          }}
          onChange={(event) => {
            setValue(event.target.value);
            pendingRef.current = true;
            debounced(event.target.value);
          }}
        />
      </label>
      <button
        type="submit"
        className="inline-flex h-11 shrink-0 items-center justify-center rounded-[2px] bg-signal px-5 font-mono text-[0.8125rem] uppercase tracking-[0.14em] text-white transition-colors hover:bg-signal/90 focus-ring"
      >
        Search
      </button>
    </form>
  );
}
