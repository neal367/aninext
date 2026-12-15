"use client";

import { HoverPrefetchLink } from "@/components/ui/hover-prefetch-link";
import { ScrollActiveNav } from "@/components/ui/scroll-active-nav";
import {
  COLLECTION_NAV_ITEMS,
  MANGA_COLLECTION_NAV_ITEMS,
} from "@/features/anime/lib/collection-config";
import { cn } from "@/lib/utils";

import type { BrowseCollection, MediaType } from "@/features/anime/types/anime";
import type { Route } from "next";

export function CollectionNav({
  activeCollection,
  mediaType = "ANIME",
}: {
  activeCollection: BrowseCollection;
  mediaType?: MediaType;
}) {
  "use memo";
  const base = mediaType === "MANGA" ? "/manga" : "/anime";
  const items = mediaType === "MANGA" ? MANGA_COLLECTION_NAV_ITEMS : COLLECTION_NAV_ITEMS;

  return (
    <ScrollActiveNav
      className="no-scrollbar flex items-center gap-6 overflow-x-auto max-sm:[mask-image:linear-gradient(to_right,black_86%,transparent)]"
      aria-label={`${mediaType === "MANGA" ? "Manga" : "Anime"} collections`}
    >
      {items.map(({ id, label }) => {
        const isActive = id === activeCollection;
        return (
          <HoverPrefetchLink
            key={id}
            href={`${base}/${id}` as Route<string>}
            {...(id === "seasonal" ? { prefetch: false } : {})}
            {...(isActive ? { "aria-current": "page" as const } : {})}
            className={cn(
              "relative flex min-h-11 shrink-0 items-center pb-3 pt-2 font-mono text-[0.8125rem] uppercase tracking-[0.16em] transition-colors",
              isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
            {isActive && (
              <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-signal" />
            )}
          </HoverPrefetchLink>
        );
      })}
    </ScrollActiveNav>
  );
}
