"use client";

import { useMemo } from "react";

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
  query = "",
}: {
  tags: TagOption[];
  selected: readonly string[];
  disabled?: boolean | undefined;
  onChange: (next: string[]) => void;
  /** Shared panel search query; filters by tag name or category. */
  query?: string | undefined;
}) {
  "use memo";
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
    <div className="space-y-2.5">
      <p className="font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground">
        {selected.length}/{MAX_TAG_FILTERS} selected
      </p>

      <div className="grid max-h-[min(16rem,40vh)] grid-cols-2 gap-0.5 overflow-y-auto pr-1 scrollbar-thin">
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
        <p className="text-xs leading-5 text-pretty text-muted-foreground">
          No tags match “{query.trim()}”.
        </p>
      )}
      {!normalized && tags.length > MAX_VISIBLE_TAGS && (
        <p className="text-xs leading-5 text-pretty text-muted-foreground">
          Showing {MAX_VISIBLE_TAGS} of {tags.length}. Search above to narrow.
        </p>
      )}
    </div>
  );
}
