"use client";

import { XIcon } from "lucide-react";

import { cn } from "@/lib/utils";

type FilterOption = { value: string; label: string };

export function FilterButton({
  active,
  onClick,
  children,
  className,
  disabled = false,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string | undefined;
  disabled?: boolean | undefined;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={cn(
        "flex min-h-11 min-w-0 items-center justify-start rounded-[2px] border px-2.5 py-1.5 text-left font-mono text-[0.8125rem] leading-tight transition-colors focus-ring",
        active
          ? "border-transparent bg-signal text-signal-foreground"
          : "border-border-soft/70 text-muted-foreground hover:bg-surface-1 hover:text-foreground",
        "disabled:pointer-events-none disabled:opacity-40",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function FilterOptionGrid({
  options,
  selected,
  onToggle,
  scroll = false,
  disabled = false,
  selectionLimit,
}: {
  options: readonly FilterOption[];
  selected: readonly string[];
  onToggle: (value: string) => void;
  scroll?: boolean | undefined;
  disabled?: boolean | undefined;
  /** Maximum selected values for a multi-select section. */
  selectionLimit?: number | undefined;
}) {
  // A single-select grid carries its "Any" placeholder as an empty value, so
  // `selected.includes("")` was true on a pristine page and the clear option
  // rendered pressed. "Nothing picked" is only "Any" when a selection exists.
  const hasSelection = options.some(
    (option) => option.value !== "" && selected.includes(option.value),
  );
  const selectedCount = selected.filter((value) => value !== "").length;
  const atLimit = selectionLimit !== undefined && selectedCount >= selectionLimit;

  return (
    <div
      className={cn(
        "grid min-w-0 grid-cols-2 gap-0.5 overflow-x-hidden",
        scroll && "max-h-[min(18rem,45vh)] overflow-y-auto pr-1 scrollbar-thin",
      )}
    >
      {options.map((option) => {
        const active = option.value === "" ? !hasSelection : selected.includes(option.value);
        // Keep selected chips actionable at the limit so a reader can swap a
        // genre out; only the unchecked extras become unavailable.
        const blocked = disabled || (atLimit && !active && option.value !== "");
        return (
          <FilterButton
            key={option.value}
            active={active}
            onClick={() => onToggle(option.value)}
            disabled={blocked}
            className="w-full"
          >
            <span className="min-w-0 truncate">{option.label}</span>
          </FilterButton>
        );
      })}
    </div>
  );
}

export function FilterChip({
  label,
  onRemove,
  className,
  disabled = false,
}: {
  label: string;
  onRemove: () => void;
  className?: string | undefined;
  disabled?: boolean | undefined;
}) {
  "use memo";
  return (
    <span
      className={cn(
        "group inline-flex items-center gap-1 rounded-[2px] bg-surface-1 py-1 pl-3 pr-1.5 font-mono text-[0.8125rem] text-foreground transition-colors hover:text-foreground",
        className,
      )}
    >
      <span className="leading-none">{label}</span>
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        className="flex size-8 shrink-0 items-center justify-center rounded-[2px] text-muted-foreground transition-colors hover:bg-signal hover:text-signal-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal disabled:pointer-events-none disabled:opacity-40"
        aria-label={`Remove ${label}`}
      >
        <XIcon className="size-3" />
      </button>
    </span>
  );
}
