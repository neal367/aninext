"use client";

import { SlidersHorizontalIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetClose,
  SheetTrigger,
} from "@/components/ui/sheet";

import { useFilterActions } from "../../hooks/use-filter-actions";
import { useFilterState } from "../../hooks/use-filter-state";
import { FilterSidebarContent } from "./filter-sidebar";

import type {
  BrowseCollection,
  ExternalLinkSourceOption,
  MediaType,
  TagOption,
} from "@/features/anime/types/anime";

export function MobileFilterDrawer({
  genres,
  tags,
  providers = [],
  collection,
  mediaType = "ANIME",
}: {
  genres: readonly string[];
  tags: TagOption[];
  providers?: readonly ExternalLinkSourceOption[] | undefined;
  collection: BrowseCollection;
  mediaType?: MediaType;
}) {
  "use memo";
  const [open, setOpen] = useState(false);
  const state = useFilterState();
  const actions = useFilterActions();
  const { facetCount } = state;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="min-h-11 rounded-[2px] border-border-soft font-mono text-[0.8125rem] uppercase tracking-[0.14em] md:hidden"
          />
        }
      >
        <SlidersHorizontalIcon className="size-3.5" />
        Filter
        {facetCount > 0 && (
          <span className="ml-1 font-mono text-[0.75rem] text-signal">{facetCount}</span>
        )}
      </SheetTrigger>
      <SheetContent
        side="left"
        className="open:flex h-dvh w-full! max-w-none! flex-col overflow-hidden overscroll-contain bg-background md:w-[min(24rem,calc(100vw-1rem))]! md:max-w-sm!"
      >
        <SheetHeader className="shrink-0 border-b border-border-soft pb-4 text-left">
          <SheetTitle className="font-mono text-[0.875rem] uppercase tracking-[0.16em]">
            Filter
          </SheetTitle>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-signal/60">
          <FilterSidebarContent
            genres={genres}
            tags={tags}
            providers={providers}
            mobile
            collection={collection}
            mediaType={mediaType}
            state={state}
            actions={actions}
          />
        </div>
        <SheetFooter className="shrink-0 border-t border-border-soft bg-background/95 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
          <SheetClose
            render={
              <Button className="min-h-11 w-full rounded-[2px] font-mono text-[0.8125rem] uppercase tracking-[0.14em]" />
            }
          >
            Done
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

export function MobileFilterDrawerFallback() {
  return <div className="min-h-11 w-24 border border-border-soft bg-surface-1/40" />;
}
