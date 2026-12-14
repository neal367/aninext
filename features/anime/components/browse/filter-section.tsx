"use client";

import { ChevronDownIcon } from "lucide-react";
import { memo, useCallback, useId, useState } from "react";

import { cn } from "@/lib/utils";

import { FilterOptionGrid } from "./filter-button";

import type { FacetFilterKey } from "../../lib/filter-constants";

export type OptionFilterKey = FacetFilterKey;

export function FilterSection({
  id,
  label,
  children,
  defaultOpen = false,
  count,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
  defaultOpen?: boolean | undefined;
  count?: number | undefined;
}) {
  "use memo";
  const [toggled, setToggled] = useState<boolean | null>(null);
  // The desktop sidebar stays in the DOM behind `hidden md:flex` while the
  // mobile drawer renders a second copy, so a constant id appeared twice and
  // aria-controls resolved to whichever copy came first.
  const uid = useId();
  const open = toggled ?? ((count ?? 0) > 0 ? true : defaultOpen);
  const contentId = `filter-${id}-${uid}`;

  return (
    <section className="border-b border-border-soft py-2.5">
      <button
        type="button"
        aria-expanded={open}
        // The panel only exists while open, so a reference to it when collapsed
        // points at nothing.
        aria-controls={open ? contentId : undefined}
        onClick={() => setToggled(!open)}
        className="flex min-h-11 w-full items-center gap-2 text-left focus-ring"
      >
        <ChevronDownIcon
          className={cn(
            "size-3 text-muted-foreground transition-transform duration-200",
            open && "rotate-180",
          )}
        />
        <span className="font-mono text-[0.8125rem] uppercase tracking-[0.14em] text-foreground">
          {label}
        </span>
        {count !== undefined && count > 0 && (
          <span className="ml-auto font-mono text-[0.75rem] text-signal">{count}</span>
        )}
      </button>
      {open && (
        <div id={contentId} className="pt-2">
          {children}
        </div>
      )}
    </section>
  );
}

export const FilterOptionSection = memo(function FilterOptionSection({
  filterKey,
  label,
  options,
  selected,
  defaultOpen = false,
  scroll = false,
  multiple,
  disabled = false,
  selectionLimit,
  updateFilter,
}: FilterOptionSectionProps) {
  const count = multiple ? selected.length : Number(Boolean(selected[0]));
  const onToggle = useCallback(
    (value: string) => {
      if (disabled) return;
      if (!multiple) {
        updateFilter(filterKey, value || undefined);
        return;
      }
      const next = selected.includes(value)
        ? selected.filter((item) => item !== value)
        : [...selected, value];
      updateFilter(filterKey, next.length ? next : undefined);
    },
    [disabled, filterKey, multiple, selected, updateFilter],
  );

  return (
    <FilterSection id={filterKey} label={label} defaultOpen={defaultOpen} count={count}>
      <FilterOptionGrid
        options={options}
        selected={selected}
        onToggle={onToggle}
        scroll={scroll}
        disabled={disabled}
        selectionLimit={selectionLimit}
      />
    </FilterSection>
  );
}, areFilterOptionsEqual);

export function areFilterOptionsEqual(
  previous: FilterOptionSectionProps,
  next: FilterOptionSectionProps,
) {
  return (
    previous.filterKey === next.filterKey &&
    previous.label === next.label &&
    previous.defaultOpen === next.defaultOpen &&
    previous.scroll === next.scroll &&
    previous.multiple === next.multiple &&
    previous.disabled === next.disabled &&
    previous.selectionLimit === next.selectionLimit &&
    previous.updateFilter === next.updateFilter &&
    sameOptions(previous.options, next.options) &&
    sameValues(previous.selected, next.selected)
  );
}

export function sameOptions(
  previous: readonly { value: string; label: string }[],
  next: readonly { value: string; label: string }[],
) {
  return (
    previous.length === next.length &&
    previous.every(
      (option, index) => option.value === next[index]?.value && option.label === next[index]?.label,
    )
  );
}

export function sameValues(previous: readonly string[], next: readonly string[]) {
  return previous.length === next.length && previous.every((value, index) => value === next[index]);
}

export type FilterOptionSectionProps = {
  filterKey: OptionFilterKey;
  label: string;
  options: readonly { value: string; label: string }[];
  selected: readonly string[];
  defaultOpen?: boolean | undefined;
  scroll?: boolean | undefined;
  multiple: boolean;
  disabled?: boolean | undefined;
  selectionLimit?: number | undefined;
  updateFilter: (key: OptionFilterKey, value: string | string[] | undefined) => void;
};
