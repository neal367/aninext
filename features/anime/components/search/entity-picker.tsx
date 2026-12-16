"use client";

import { SearchIcon, XIcon } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { useDebouncedCallback } from "../../hooks/use-debounced-callback";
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
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<ReactNode>(null);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  // Resolve the selected entity's display name once (cached server-side).
  useEffect(() => {
    if (!selectedId) {
      setSelectedName(null);
      return;
    }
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

  const search = useDebouncedCallback((value: string) => {
    const requestId = requestIdRef.current;
    void (async () => {
      const render = kind === "studio" ? renderStudioOptions : renderCharacterOptions;
      try {
        const nextOptions = await render(value, pathname, searchParams);
        if (requestId === requestIdRef.current) setOptions(nextOptions);
      } catch {
        if (requestId === requestIdRef.current) {
          setOptions(<p className="text-[0.8125rem] text-muted-foreground">Search unavailable.</p>);
        }
      }
    })();
  }, 300);

  useEffect(
    () => () => {
      requestIdRef.current += 1;
      search.cancel();
    },
    [search],
  );

  // Server-rendered option links snapshot the URL they were requested with.
  // Once that URL changes, discard both the query and any late response so a
  // click can never roll back filters the visitor just changed.
  useEffect(() => {
    requestIdRef.current += 1;
    search.cancel();
    setQuery("");
    setOptions(null);
  }, [pathname, searchParams, search]);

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
          onChange={(event) => {
            const next = event.target.value;
            setQuery(next);
            requestIdRef.current += 1;
            if (!next.trim()) {
              search.cancel();
              setOptions(null);
              return;
            }
            search.run(next);
          }}
          className="h-9 w-full rounded-[2px] border border-border-soft bg-surface-1 pl-8 pr-2.5 font-mono text-[0.8125rem] text-foreground outline-none placeholder:text-muted-foreground focus-ring disabled:opacity-50"
        />
      </label>
      {options}
    </div>
  );
}
