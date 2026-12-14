"use client";

import {
  Building2Icon,
  CalendarIcon,
  ClockIcon,
  MessageSquareIcon,
  StarIcon,
  TrendingUpIcon,
  TrophyIcon,
  UserIcon,
  UsersIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  COLLECTION_NAV_ITEMS,
  MANGA_COLLECTION_NAV_ITEMS,
} from "@/features/anime/lib/collection-config";
import { MAX_SEARCH_CHARS } from "@/features/anime/lib/filter-limits";

import type { AnimeCollection, MangaCollection } from "@/features/anime/types/anime";
import type { Route } from "next";

const COLLECTION_ICONS: Record<AnimeCollection, React.ReactNode> = {
  trending: <TrendingUpIcon aria-hidden="true" />,
  popular: <StarIcon aria-hidden="true" />,
  top100: <StarIcon aria-hidden="true" />,
  upcoming: <CalendarIcon aria-hidden="true" />,
  seasonal: <ClockIcon aria-hidden="true" />,
  alltimepopular: <StarIcon aria-hidden="true" />,
};

const MANGA_COLLECTION_ICONS: Record<MangaCollection, React.ReactNode> = {
  trending: <TrendingUpIcon aria-hidden="true" />,
  popular: <StarIcon aria-hidden="true" />,
  top100: <TrophyIcon aria-hidden="true" />,
  upcoming: <CalendarIcon aria-hidden="true" />,
  newest: <ClockIcon aria-hidden="true" />,
};

export function SearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function close() {
    onOpenChange(false);
    setQuery("");
  }

  function search() {
    const value = query.trim();
    if (!value) return;
    router.push(`/search?q=${encodeURIComponent(value)}`);
    close();
  }

  function navigateTo(path: Route) {
    router.push(path);
    close();
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Search"
      description="Find an anime, manga, character, staff member, or studio."
    >
      <Command>
        <CommandInput
          aria-label="Search anime, manga, characters, staff, and studios"
          autoComplete="off"
          maxLength={MAX_SEARCH_CHARS}
          placeholder="Search everything"
          value={query}
          onValueChange={setQuery}
          onKeyDown={(event) => {
            if (event.key === "Enter") search();
          }}
        />
        <CommandList>
          <CommandEmpty>
            {query ? "Press Enter to search everything." : "No commands."}
          </CommandEmpty>
          <CommandGroup heading="Collections">
            {COLLECTION_NAV_ITEMS.map(({ id, label }) => (
              <CommandItem key={id} onSelect={() => navigateTo(`/anime/${id}`)}>
                {COLLECTION_ICONS[id]}
                {label}
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Manga">
            {MANGA_COLLECTION_NAV_ITEMS.map(({ id, label }) => (
              <CommandItem key={id} onSelect={() => navigateTo(`/manga/${id}`)}>
                {MANGA_COLLECTION_ICONS[id]}
                {label}
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Pages">
            <CommandItem onSelect={() => navigateTo("/airing")}>
              <ClockIcon aria-hidden="true" />
              Airing schedule
            </CommandItem>
            <CommandItem onSelect={() => navigateTo("/reviews")}>
              <MessageSquareIcon aria-hidden="true" />
              Reviews
            </CommandItem>
            <CommandItem onSelect={() => navigateTo("/rankings")}>
              <TrophyIcon aria-hidden="true" />
              Seasonal rankings
            </CommandItem>
            <CommandItem onSelect={() => navigateTo("/character/top")}>
              <UsersIcon aria-hidden="true" />
              Top characters
            </CommandItem>
            <CommandItem onSelect={() => navigateTo("/staff/top")}>
              <UserIcon aria-hidden="true" />
              Top staff
            </CommandItem>
            <CommandItem onSelect={() => navigateTo("/studio/top")}>
              <Building2Icon aria-hidden="true" />
              Top studios
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
