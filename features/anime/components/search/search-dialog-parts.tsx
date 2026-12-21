"use client";

import {
  ActivityIcon,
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
} from "lucide-react";
import { Fragment } from "react";

import { CommandGroup, CommandItem } from "@/components/ui/command";
import { MediaImage } from "@/components/ui/media-image";
import { collectionHref } from "@/lib/routes";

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

export interface PaletteGroup {
  kind: PaletteKind;
  label: string;
  items: PaletteItem[];
}

export function groupPaletteResults(items: readonly PaletteItem[]): PaletteGroup[] {
  return RESULT_GROUPS.map((group) => ({
    ...group,
    items: items.filter((item) => item.kind === group.kind),
  })).filter((group) => group.items.length > 0);
}

export function QuickPaletteGroups({ onSelect }: { onSelect: (path: Route) => void }) {
  "use memo";
  return QUICK_GROUPS.map((group, index) => (
    <Fragment key={group.heading}>
      <CommandGroup heading={group.heading} className={index > 0 ? "mt-1" : undefined}>
        {group.items.map((item) => {
          const Icon = item.icon;
          return (
            <CommandItem
              key={item.href}
              value={`quick:${item.href}`}
              onSelect={() => onSelect(item.href)}
            >
              <Icon aria-hidden="true" className="text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
            </CommandItem>
          );
        })}
      </CommandGroup>
    </Fragment>
  ));
}

export function PaletteResultGroups({
  groups,
  onSelect,
}: {
  groups: readonly PaletteGroup[];
  onSelect: (path: Route) => void;
}) {
  "use memo";
  return groups.map((group) => (
    <CommandGroup key={group.kind} heading={group.label}>
      {group.items.map((item) => (
        <CommandItem key={item.id} value={item.id} onSelect={() => onSelect(item.href as Route)}>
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
  ));
}

function PaletteThumb({ item }: { item: PaletteItem }) {
  "use memo";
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
