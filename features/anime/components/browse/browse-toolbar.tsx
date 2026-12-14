"use client";

import { SearchBar } from "@/features/anime/components/search/search-bar";

import type { MediaType } from "@/features/anime/types/anime";

/**
 * Sticky collection toolbar: one search field (desktop sidebar and mobile
 * row used to mount two copies that fought over the URL) plus a slot for
 * the mobile filter trigger. Height is fixed (h-16) so the sidebar and
 * active-filter stick offsets below it stay deterministic: 56px site
 * header + 64px toolbar.
 */
export function BrowseToolbar({
  mediaType,
  filterSlot,
}: {
  mediaType: MediaType;
  filterSlot?: React.ReactNode;
}) {
  return (
    <div className="sticky top-14 z-40 -mx-4 border-b border-border-soft bg-background/85 backdrop-blur-2xl sm:-mx-7 lg:-mx-10">
      <div className="mx-auto flex h-16 w-full max-w-[1760px] items-center gap-3 px-4 sm:px-7 lg:px-10">
        <div className="min-w-0 flex-1">
          <SearchBar mediaType={mediaType} />
        </div>
        {filterSlot}
      </div>
    </div>
  );
}
