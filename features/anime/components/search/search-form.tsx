"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { Spinner } from "@/components/ui/spinner";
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
  const [isPending, startTransition] = useTransition();
  const [value, setValue] = useState(params.query);
  const focusedRef = useRef(false);
  const pendingRef = useRef(false);
  const requestedRef = useRef(params.query);
  const issuedRef = useRef(new Set<string>());

  // useDebouncedCallback keeps the latest callback in a ref, so this closure
  // can read `params` directly without writing a ref during render.
  const commit = (next: string) => {
    const query = next.trim();
    requestedRef.current = query;
    if (query === params.query) {
      pendingRef.current = false;
      issuedRef.current.clear();
      return;
    }
    issuedRef.current.add(query);
    pendingRef.current = true;
    startTransition(() => {
      router.replace(searchHref({ ...params, query, page: 1 }), { scroll: false });
    });
  };
  const debounced = useDebouncedCallback(commit, 500);

  useEffect(() => {
    const committed = params.query;
    const wasPending = pendingRef.current;
    if (wasPending && committed !== requestedRef.current && issuedRef.current.has(committed)) {
      issuedRef.current.delete(committed);
      return;
    }
    const isOwnLatest = wasPending && committed === requestedRef.current;
    pendingRef.current = false;
    issuedRef.current.clear();
    if (!isOwnLatest || !focusedRef.current) setValue(committed);
  }, [params.query]);

  useEffect(
    () => () => {
      debounced.cancel();
    },
    [debounced],
  );

  function handleClear() {
    setValue("");
    debounced.cancel();
    pendingRef.current = false;
    issuedRef.current.clear();
    requestedRef.current = "";
    commit("");
  }

  return (
    <form
      role="search"
      aria-label="Search AniList"
      className="flex w-full items-center gap-2 sm:gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        debounced.cancel();
        pendingRef.current = false;
        commit(value);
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
          placeholder="Search anime, manga, people…"
          aria-label="Search anime, manga, characters, staff, studios, and users"
          autoComplete="off"
          className="h-11 w-full rounded-[2px] border border-border-soft bg-surface-1 pl-10 pr-10 font-mono text-[0.875rem] text-foreground placeholder:text-muted-foreground focus-ring [&::-webkit-search-cancel-button]:hidden"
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
            requestedRef.current = event.target.value.trim();
            debounced.run(event.target.value);
          }}
        />
        {value && (
          <button
            type="button"
            onClick={handleClear}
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
        className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[2px] bg-signal px-4 font-mono text-[0.8125rem] uppercase tracking-[0.14em] text-signal-foreground transition-colors hover:bg-signal/90 focus-ring disabled:opacity-70 sm:px-5"
        disabled={isPending}
      >
        {isPending ? <Spinner className="size-4" /> : null}
        <span>{isPending ? "Searching" : "Search"}</span>
      </button>
    </form>
  );
}
