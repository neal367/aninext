"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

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
  const [, startTransition] = useTransition();
  // The input owns its text while focused or while a debounced edit is in
  // flight. Syncing from the URL on every param change used to roll typed
  // characters back whenever an older commit landed mid-typing.
  const focusedRef = useRef(false);
  const pendingRef = useRef(false);
  const requestedRef = useRef("");
  const issuedRef = useRef(new Set<string>());
  // Entity catalogs (studio/character) can't combine with text search.
  const entityActive = searchParams.has("studio") || searchParams.has("character");

  const updateSearch = useCallback(
    (nextValue: string) => {
      const nextQuery = nextValue.trim();
      requestedRef.current = nextQuery;
      if (nextQuery === (searchParams.get("search") ?? "")) {
        pendingRef.current = false;
        issuedRef.current.clear();
        return;
      }
      const params = new URLSearchParams(currentSearch());
      if (nextQuery) params.set("search", nextQuery);
      else params.delete("search");
      const query = params.toString();
      rememberSearch(query);
      issuedRef.current.add(nextQuery);
      pendingRef.current = true;
      startTransition(() => {
        router.replace(query ? `?${query}` : "?", { scroll: false });
      });
    },
    [router, searchParams],
  );
  const debouncedUpdate = useDebouncedCallback(updateSearch, 450);

  useEffect(() => {
    forgetSearch();
    issuedRef.current.clear();
  }, [pathname]);

  useEffect(() => {
    const clearPending = () => forgetSearch();
    window.addEventListener("popstate", clearPending);
    return () => window.removeEventListener("popstate", clearPending);
  }, []);

  useEffect(() => {
    const committed = searchParams.get("search") ?? "";
    const wasPending = pendingRef.current;
    if (wasPending && committed !== requestedRef.current && issuedRef.current.has(committed)) {
      issuedRef.current.delete(committed);
      clearPendingSearchIfCommitted(searchParams);
      return;
    }
    const isOwnLatest = wasPending && committed === requestedRef.current;
    pendingRef.current = false;
    issuedRef.current.clear();
    if (!isOwnLatest || !focusedRef.current) setValue(committed);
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
    pendingRef.current = false;
    issuedRef.current.clear();
    requestedRef.current = "";
    updateSearch("");
  }

  return (
    <form role="search" aria-label={`Search ${label}`} onSubmit={handleSubmit} className="w-full">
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
          value={value}
          placeholder={entityActive ? "Search unavailable in catalog mode" : `Search ${label}`}
          className="h-full w-full min-w-0 bg-transparent px-2 font-mono text-sm text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
          onFocus={() => {
            focusedRef.current = true;
          }}
          onBlur={() => {
            focusedRef.current = false;
            debouncedUpdate.flush();
          }}
          onChange={(event) => {
            const nextValue = event.target.value;
            setValue(nextValue);
            pendingRef.current = true;
            requestedRef.current = nextValue.trim();
            debouncedUpdate.run(nextValue);
          }}
          aria-label={`Search ${label}`}
        />
        {value && (
          <button
            type="button"
            onClick={handleClear}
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
