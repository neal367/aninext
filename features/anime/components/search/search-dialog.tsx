"use client";

import { ArrowRightIcon, SearchIcon, XIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, type ReactNode } from "react";

import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Crossfade } from "@/components/ui/crossfade";
import { ShortcutKey } from "@/components/ui/shortcut-key";
import { Spinner } from "@/components/ui/spinner";
import { useAsyncSearch } from "@/features/anime/hooks/use-async-search";
import { MAX_SEARCH_CHARS } from "@/features/anime/lib/filter-limits";

import {
  PaletteResultGroups,
  QuickPaletteGroups,
  groupPaletteResults,
} from "./search-dialog-parts";
import { searchPalette } from "./search-palette-action";

import type { PaletteItem } from "./search-palette-types";
import type { Route } from "next";

const EMPTY_PALETTE_ITEMS: PaletteItem[] = [];

async function searchPaletteItems(value: string): Promise<PaletteItem[]> {
  const response = await searchPalette(value);
  if (!response.ok) throw new Error("Search unavailable");
  return response.items;
}

export function SearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  "use memo";
  const router = useRouter();
  // Bounded per-session memo and a failure cooldown keep backspacing/reopening
  // from touching a degraded AniList again; the full search page stays
  // available via Enter.
  const {
    query,
    setQuery: handleQueryChange,
    reset,
    result,
    status,
  } = useAsyncSearch<PaletteItem[]>({
    search: searchPaletteItems,
    delay: 450,
    minLength: 2,
    cacheSize: 25,
    cooldownMs: 15_000,
  });
  const items = result ?? EMPTY_PALETTE_ITEMS;

  // The parent can close the dialog without going through `handleOpenChange`
  // (Ctrl/Cmd+K toggle). Clear any half-typed query so the next open is fresh.
  useEffect(() => {
    if (!open) reset();
  }, [open, reset]);

  const handleOpenChange = useCallback(
    (next: boolean) => {
      onOpenChange(next);
      if (!next) reset();
    },
    [onOpenChange, reset],
  );

  const navigateTo = useCallback(
    (path: Route) => {
      router.push(path, { transitionTypes: ["nav-forward"] });
      handleOpenChange(false);
    },
    [router, handleOpenChange],
  );

  const searchAll = useCallback(() => {
    const value = query.trim();
    if (!value) return;
    router.push(`/search?q=${encodeURIComponent(value)}` as Route, {
      transitionTypes: ["nav-forward"],
    });
    handleOpenChange(false);
  }, [query, router, handleOpenChange]);

  const trimmedQuery = query.trim();
  const groupedResults = useMemo(() => groupPaletteResults(items), [items]);
  // Keep the result subtree mounted while typing; only the idle/search mode
  // boundary remounts. Per-keystroke remounts threw away DOM and focus state
  // for every status transition.
  const paletteMode = trimmedQuery === "" ? "quick" : "search";

  let inputTrailing: ReactNode = null;
  if (status === "loading") {
    inputTrailing = <Spinner className="size-4 shrink-0 text-muted-foreground" />;
  } else if (query) {
    inputTrailing = (
      <button
        type="button"
        onClick={() => handleQueryChange("")}
        onMouseDown={(event) => event.preventDefault()}
        aria-label="Clear search"
        className="flex size-8 shrink-0 items-center justify-center rounded-[2px] text-muted-foreground transition-colors hover:text-foreground focus-ring"
      >
        <XIcon className="size-3.5" />
      </button>
    );
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={handleOpenChange}
      title="Search"
      description="Find an anime, manga, character, staff member, studio, or user."
    >
      <Command shouldFilter={false}>
        <CommandInput
          aria-label="Search anime, manga, characters, staff, studios, and users"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={MAX_SEARCH_CHARS}
          placeholder="Search anime, manga, people, studios…"
          value={query}
          onValueChange={handleQueryChange}
          trailing={inputTrailing}
        />
        <CommandList>
          <Crossfade key={paletteMode} name="search-palette">
            {trimmedQuery === "" ? (
              <QuickPaletteGroups onSelect={navigateTo} />
            ) : (
              <>
                <CommandGroup heading="Search">
                  <CommandItem value="search:all" onSelect={searchAll}>
                    <SearchIcon aria-hidden="true" className="text-signal" />
                    <span className="min-w-0 flex-1 truncate">
                      Search all for &ldquo;{trimmedQuery}&rdquo;
                    </span>
                    <ArrowRightIcon aria-hidden="true" className="size-3.5 text-muted-foreground" />
                  </CommandItem>
                </CommandGroup>

                {trimmedQuery.length === 1 && (
                  <p
                    role="status"
                    className="px-3 py-6 text-center font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
                  >
                    Type one more character to search.
                  </p>
                )}

                {status === "loading" && (
                  <p
                    role="status"
                    className="flex items-center justify-center gap-2 px-3 py-7 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
                  >
                    <Spinner className="size-3.5" />
                    Searching…
                  </p>
                )}

                {status === "error" && (
                  <p
                    role="status"
                    className="px-3 py-7 text-center font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
                  >
                    Search unavailable right now. Press Enter to search the full page.
                  </p>
                )}

                {status === "ready" && items.length === 0 && (
                  <p role="status" className="px-3 py-7 text-center text-sm text-muted-foreground">
                    No matches for &ldquo;{trimmedQuery}&rdquo;. Try a shorter name.
                  </p>
                )}

                <PaletteResultGroups groups={groupedResults} onSelect={navigateTo} />
              </>
            )}
          </Crossfade>
        </CommandList>
        <div className="flex shrink-0 items-center justify-center gap-3 bg-surface-1/30 px-4 py-2.5 font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground sm:justify-between">
          <span className="hidden items-center gap-3 sm:flex">
            <span>↑↓ select</span>
            <span>↵ open</span>
            <span>esc close</span>
          </span>
          <span className="sm:hidden">Tap a result</span>
          <span className="hidden items-center gap-1.5 sm:flex">
            <ShortcutKey className="text-foreground/70" /> toggle · / open
          </span>
        </div>
      </Command>
    </CommandDialog>
  );
}
