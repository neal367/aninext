"use client";

import { SearchIcon } from "lucide-react";
import { useMemo, useState } from "react";

import { MAX_TAG_FILTERS } from "../../lib/filter-limits";
import { FilterButton } from "./filter-button";

import type { TagOption } from "../../types/anime";

/** The picker shows a searchable window instead of rendering ~400 buttons. */
const MAX_VISIBLE_TAGS = 60;

export function TagFilter({
  tags,
  selected,
  disabled = false,
  onChange,
}: {
  tags: TagOption[];
  selected: readonly string[];
  disabled?: boolean | undefined;
  onChange: (next: string[]) => void;
}) {
  "use memo";
  const [query, setQuery] = useState("");
  const normalized = query.trim().toLowerCase();
  const atLimit = selected.length >= MAX_TAG_FILTERS;

  const visible = useMemo(() => {
    const selectedSet = new Set(selected);
    const matches = normalized
      ? tags.filter(
          (tag) =>
            tag.name.toLowerCase().includes(normalized) ||
            (tag.category?.toLowerCase().includes(normalized) ?? false),
        )
      : tags;

    return [...matches]
      .sort(
        (a, b) =>
          Number(selectedSet.has(b.name)) - Number(selectedSet.has(a.name)) ||
          a.name.localeCompare(b.name, "en"),
      )
      .slice(0, MAX_VISIBLE_TAGS);
  }, [normalized, selected, tags]);

  function toggle(name: string) {
    if (disabled) return;
    if (selected.includes(name)) {
      onChange(selected.filter((value) => value !== name));
      return;
    }
    if (!atLimit) onChange([...selected, name]);
  }

  return (
    <div className="space-y-3">
      <label className="relative block">
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search tags"
          aria-label="Search tags"
          autoComplete="off"
          disabled={disabled}
          className="h-9 w-full rounded-[2px] border border-border-soft bg-surface-1 pl-8 pr-2.5 font-mono text-[0.8125rem] text-foreground placeholder:text-muted-foreground focus-ring disabled:opacity-40"
        />
      </label>

      <p className="font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground">
        {selected.length}/{MAX_TAG_FILTERS} selected
      </p>

      <div className="grid max-h-[min(18rem,45vh)] grid-cols-2 gap-0.5 overflow-y-auto pr-1 scrollbar-thin">
        {visible.map((tag) => {
          const active = selected.includes(tag.name);
          const blocked = disabled || (atLimit && !active);
          return (
            <FilterButton
              key={tag.name}
              active={active}
              onClick={() => toggle(tag.name)}
              disabled={blocked}
              className="w-full"
            >
              <span className="min-w-0 truncate">{tag.name}</span>
            </FilterButton>
          );
        })}
      </div>

      {visible.length === 0 && (
        <p className="font-mono text-[0.75rem] text-muted-foreground">
          No tags match “{query.trim()}”.
        </p>
      )}
      {!normalized && tags.length > MAX_VISIBLE_TAGS && (
        <p className="font-mono text-[0.6875rem] text-muted-foreground">
          Showing {MAX_VISIBLE_TAGS} of {tags.length}. Search to narrow.
        </p>
      )}
    </div>
  );
}
