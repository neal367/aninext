"use client";

import {
  ActivityIcon,
  ArrowRightIcon,
  BookOpenIcon,
  Building2Icon,
  CalendarDaysIcon,
  MessageSquareIcon,
  MessagesSquareIcon,
  SearchIcon,
  StarIcon,
  ThumbsUpIcon,
  TrendingUpIcon,
  TrophyIcon,
  UserIcon,
  UsersIcon,
  XIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";

import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { MediaImage } from "@/components/ui/media-image";
import { ShortcutKey } from "@/components/ui/shortcut-key";
import { Spinner } from "@/components/ui/spinner";
import { MAX_SEARCH_CHARS } from "@/features/anime/lib/filter-limits";
import { collectionHref } from "@/lib/routes";

import { searchPalette } from "./search-palette-action";

import type { PaletteItem, PaletteKind } from "./search-palette-types";
import type { Route } from "next";

const QUICK_GROUPS: ReadonlyArray<{
  heading: string;
  items: ReadonlyArray<{ label: string; href: Route; icon: typeof SearchIcon }>;
}> = [
  {
    heading: "Browse",
    items: [
      { label: "Trending anime", href: collectionHref("trending"), icon: TrendingUpIcon },
      {
        label: "Trending manga",
        href: collectionHref("trending", "MANGA"),
        icon: BookOpenIcon,
      },
      { label: "Airing schedule", href: "/airing", icon: CalendarDaysIcon },
      { label: "Top 100 anime", href: collectionHref("top100"), icon: StarIcon },
      { label: "Seasonal rankings", href: "/rankings", icon: TrophyIcon },
    ],
  },
  {
    heading: "Explore",
    items: [
      { label: "Reviews", href: "/reviews", icon: MessageSquareIcon },
      { label: "Forum threads", href: "/threads", icon: MessagesSquareIcon },
      { label: "Community activity", href: "/activity", icon: ActivityIcon },
      { label: "Top characters", href: "/character/top", icon: UsersIcon },
      { label: "Top staff", href: "/staff/top", icon: UserIcon },
      { label: "Top studios", href: "/studio/top", icon: Building2Icon },
      { label: "Community recommendations", href: "/recommendations", icon: ThumbsUpIcon },
    ],
  },
];

const RESULT_GROUPS: ReadonlyArray<{ kind: PaletteKind; label: string }> = [
  { kind: "anime", label: "Anime" },
  { kind: "manga", label: "Manga" },
  { kind: "character", label: "Characters" },
  { kind: "staff", label: "Staff" },
  { kind: "studio", label: "Studios" },
  { kind: "user", label: "Users" },
];

type SearchStatus = "idle" | "loading" | "ready" | "error";

export function SearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<PaletteItem[]>([]);
  const [status, setStatus] = useState<SearchStatus>("idle");
  const requestIdRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Bounded per-session memo: re-opening or backspacing to a query already
  // typed must not touch AniList again.
  const cacheRef = useRef(new Map<string, PaletteItem[]>());
  // Back off after a failed lookup instead of hammering a degraded AniList on
  // every keystroke; the full search page remains available via Enter.
  const cooldownUntilRef = useRef(0);

  function cancelPending() {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }

  useEffect(
    () => () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    },
    [],
  );

  // The parent can close the dialog without going through `handleOpenChange`
  // (Ctrl/Cmd+K toggle). Clear any half-typed query so the next open is fresh.
  useEffect(() => {
    if (open) return;
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    requestIdRef.current += 1;
    setQuery("");
    setItems([]);
    setStatus("idle");
  }, [open]);

  function reset() {
    cancelPending();
    requestIdRef.current += 1;
    setQuery("");
    setItems([]);
    setStatus("idle");
  }

  function handleOpenChange(next: boolean) {
    onOpenChange(next);
    if (!next) reset();
  }

  function handleQueryChange(next: string) {
    setQuery(next);
    cancelPending();
    const requestId = ++requestIdRef.current;
    const trimmed = next.trim();

    if (trimmed.length < 2) {
      setItems([]);
      setStatus("idle");
      return;
    }

    const cacheKey = trimmed.toLowerCase();
    const cached = cacheRef.current.get(cacheKey);
    if (cached) {
      setItems(cached);
      setStatus("ready");
      return;
    }

    if (Date.now() < cooldownUntilRef.current) {
      setItems([]);
      setStatus("error");
      return;
    }

    setItems([]);
    setStatus("loading");
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      void searchPalette(trimmed)
        .then((result) => {
          if (requestIdRef.current !== requestId) return;
          if (result.ok) {
            cooldownUntilRef.current = 0;
            if (cacheRef.current.size >= 25) {
              const oldest = cacheRef.current.keys().next().value;
              if (oldest !== undefined) cacheRef.current.delete(oldest);
            }
            cacheRef.current.set(cacheKey, result.items);
            setItems(result.items);
            setStatus("ready");
          } else {
            cooldownUntilRef.current = Date.now() + 15_000;
            setItems([]);
            setStatus("error");
          }
        })
        .catch(() => {
          if (requestIdRef.current !== requestId) return;
          cooldownUntilRef.current = Date.now() + 15_000;
          setItems([]);
          setStatus("error");
        });
    }, 450);
  }

  function searchAll() {
    const value = query.trim();
    if (!value) return;
    router.push(`/search?q=${encodeURIComponent(value)}` as Route, {
      transitionTypes: ["nav-forward"],
    });
    handleOpenChange(false);
  }

  function navigateTo(path: Route) {
    router.push(path, { transitionTypes: ["nav-forward"] });
    handleOpenChange(false);
  }

  const trimmedQuery = query.trim();
  const groupedResults = RESULT_GROUPS.map((group) => ({
    ...group,
    items: items.filter((item) => item.kind === group.kind),
  })).filter((group) => group.items.length > 0);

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
          {trimmedQuery === "" ? (
            QUICK_GROUPS.map((group, index) => (
              <Fragment key={group.heading}>
                <CommandGroup heading={group.heading} className={index > 0 ? "mt-1" : undefined}>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <CommandItem
                        key={item.href}
                        value={`quick:${item.href}`}
                        onSelect={() => navigateTo(item.href)}
                      >
                        <Icon aria-hidden="true" className="text-muted-foreground" />
                        <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              </Fragment>
            ))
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

              {groupedResults.map((group) => (
                <CommandGroup key={group.kind} heading={group.label}>
                  {group.items.map((item) => (
                    <CommandItem
                      key={item.id}
                      value={item.id}
                      onSelect={() => navigateTo(item.href as Route)}
                    >
                      <PaletteThumb item={item} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-serif text-[0.9375rem] leading-snug text-foreground">
                          {item.title}
                        </span>
                        {item.subtitle && (
                          <span className="mt-0.5 block truncate font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-muted-foreground">
                            {item.subtitle}
                          </span>
                        )}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))}
            </>
          )}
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

function PaletteThumb({ item }: { item: PaletteItem }) {
  const isPoster = item.kind === "anime" || item.kind === "manga";
  if (item.image) {
    return (
      <span
        className={
          isPoster
            ? "relative h-11 w-8 shrink-0 overflow-hidden rounded-[2px] bg-surface-2"
            : "relative size-9 shrink-0 overflow-hidden rounded-full bg-surface-2"
        }
      >
        <MediaImage
          src={item.image}
          alt=""
          fill
          sizes={isPoster ? "32px" : "36px"}
          className="object-cover"
        />
      </span>
    );
  }

  return (
    <span
      className={
        isPoster
          ? "flex h-11 w-8 shrink-0 items-center justify-center rounded-[2px] bg-surface-2 font-serif text-sm text-muted-foreground"
          : "flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-2 font-serif text-sm text-muted-foreground"
      }
      aria-hidden="true"
    >
      {item.title.charAt(0).toUpperCase()}
    </span>
  );
}
