"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { Crossfade } from "@/components/ui/crossfade";

import { useAsyncSearch } from "../../hooks/use-async-search";
import { MAX_SEARCH_CHARS } from "../../lib/filter-limits";
import {
  renderCharacterOptions,
  renderStudioOptions,
  resolveCharacterName,
  resolveStudioName,
} from "./entity-picker-action";

export function EntityPicker({
  kind,
  label,
  selectedId,
  disabled = false,
  onClear,
}: {
  kind: "studio" | "character";
  label: string;
  selectedId: string;
  disabled?: boolean | undefined;
  onClear: () => void;
}) {
  "use memo";
  const pathname = usePathname() ?? "/anime/trending";
  const searchParams = useSearchParams().toString();
  const [selectedName, setSelectedName] = useState<string | null>(null);

  // Resolve the selected entity's display name once (cached server-side).
  useEffect(() => {
    setSelectedName(null);
    if (!selectedId) return;
    let cancelled = false;
    const resolve = kind === "studio" ? resolveStudioName : resolveCharacterName;
    void resolve(Number(selectedId))
      .then((name) => {
        if (!cancelled) setSelectedName(name);
      })
      .catch(() => {
        if (!cancelled) setSelectedName(null);
      });
    return () => {
      cancelled = true;
    };
  }, [kind, selectedId]);

  const {
    query,
    setQuery: search,
    reset,
    result: options,
    status,
  } = useAsyncSearch<ReactNode>({
    search: (value) =>
      kind === "studio"
        ? renderStudioOptions(value, pathname, searchParams)
        : renderCharacterOptions(value, pathname, searchParams),
    delay: 300,
    // Option links snapshot the URL they were rendered for; never reuse a
    // cached list after the route or query string changes.
    cacheScope: `${pathname}?${searchParams}`,
    clearWhileLoading: false,
  });

  // Server-rendered option links snapshot the URL they were requested with.
  // Once that URL changes, discard both the query and any late response so a
  // click can never roll back filters the visitor just changed.
  useEffect(() => {
    reset();
  }, [pathname, searchParams, reset]);

  // `clearWhileLoading` keeps the previous list on screen while the next query
  // loads, so the crossfade key only moves when a resolved list arrives.
  const optionsKey =
    status === "ready" ? `ready:${query.trim()}` : status === "error" ? "error" : "idle";

  return (
    <div>
      {selectedId && (
        <div className="mb-2 flex items-center gap-2">
          <span className="inline-flex min-h-8 items-center gap-1.5 rounded-[2px] bg-signal px-2.5 font-mono text-[0.75rem] text-signal-foreground">
            {selectedName ?? `#${selectedId}`}
            <button
              type="button"
              onClick={onClear}
              aria-label={`Clear ${label.toLowerCase()} filter`}
              className="flex size-5 items-center justify-center rounded-[1px] transition-opacity hover:opacity-70 focus-ring"
            >
              <XIcon className="size-3.5" />
            </button>
          </span>
        </div>
      )}
      <label className="relative block">
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="search"
          value={query}
          disabled={disabled}
          maxLength={MAX_SEARCH_CHARS}
          autoComplete="off"
          placeholder={`Find a ${label.toLowerCase()}…`}
          aria-label={`Find a ${label.toLowerCase()}`}
          onChange={(event) => search(event.target.value)}
          className="h-9 w-full rounded-[2px] border border-border-soft bg-surface-1 pl-8 pr-2.5 font-mono text-[0.8125rem] text-foreground outline-none placeholder:text-muted-foreground focus-ring disabled:opacity-50"
        />
      </label>
      <Crossfade key={optionsKey} name={`entity-picker-${kind}-options`}>
        {options ??
          (status === "error" ? (
            <p className="text-[0.8125rem] text-muted-foreground">Search unavailable.</p>
          ) : null)}
      </Crossfade>
    </div>
  );
}
