"use client";

import { SlidersHorizontalIcon, XIcon } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

import { loadBrowseVocabularyAction } from "./filter-vocabulary-action";

import type { FilterActions } from "../../hooks/use-filter-actions";
import type { FilterStateResult } from "../../hooks/use-filter-state";
import type {
  BrowseCollection,
  ExternalLinkSourceOption,
  MediaType,
  TagOption,
} from "@/features/anime/types/anime";

type FilterVocabulary = {
  tags: TagOption[];
  providers: ExternalLinkSourceOption[];
};

const EMPTY_VOCABULARY: FilterVocabulary = { tags: [], providers: [] };

// The facet body (entity pickers, tag search, option grids) is sizeable and
// only useful after the dialog opens. Keep the closed-dialog markup out of the
// collection route's first-load JS and HTML; it loads once on first open.
const FilterPanelContent = dynamic(
  () => import("./filter-panel-content").then((mod) => mod.FilterPanelContent),
  {
    ssr: false,
    loading: () => (
      <div className="space-y-3 py-4" aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="h-11 rounded-[2px] bg-surface-1/60" />
        ))}
      </div>
    ),
  },
);

/**
 * The one filter surface for collections, desktop and mobile alike: a
 * right-side panel with a filter-wide search, selected-filter chips,
 * collapsible facet groups, live URL updates behind it, and a sticky footer
 * commit. Replaces the old sidebar + mobile drawer pair.
 */
export function FilterPanel({
  collection,
  mediaType = "ANIME",
  state,
  actions,
}: {
  collection: BrowseCollection;
  mediaType?: MediaType | undefined;
  state: FilterStateResult;
  actions: FilterActions;
}) {
  "use memo";
  const [open, setOpen] = useState(false);
  const [panelRequested, setPanelRequested] = useState(false);
  const [vocabulary, setVocabulary] = useState<FilterVocabulary | null>(null);
  const [vocabularyLoading, setVocabularyLoading] = useState(false);
  const vocabularyRequestRef = useRef<Promise<void> | null>(null);
  const { facetCount } = state;
  const { clearAll } = actions;

  // Tags and streaming providers are optional facets and only needed once the
  // panel opens; load them lazily so closed browse pages do not serialize the
  // whole vocabulary into the RSC payload. Hover/focus warms the same request.
  const ensureVocabulary = useCallback(() => {
    if (vocabulary || vocabularyRequestRef.current) return;
    setVocabularyLoading(true);
    vocabularyRequestRef.current = loadBrowseVocabularyAction()
      .then((next) => setVocabulary(next))
      .catch(() => setVocabulary(EMPTY_VOCABULARY))
      .finally(() => setVocabularyLoading(false));
  }, [vocabulary]);

  // Picking a studio or character switches the whole result set to a catalog;
  // close the panel so the updated results are visible immediately. Clearing
  // an entity keeps the panel open for a quick re-pick. Adjusting during render
  // (per React's "adjust state when a prop changes" pattern) avoids an extra
  // stale render and an Effect.
  const entityKey = `${state.state.studio}:${state.state.character}`;
  const [previousEntityKey, setPreviousEntityKey] = useState(entityKey);
  if (entityKey !== previousEntityKey) {
    setPreviousEntityKey(entityKey);
    if (open && (state.state.studio || state.state.character)) setOpen(false);
  }

  function handleOpenChange(next: boolean) {
    if (next) {
      setPanelRequested(true);
      ensureVocabulary();
    }
    setOpen(next);
  }

  // Warm the lazy facet chunk and vocabulary on hover/focus so the first open
  // renders real controls instead of flashing the loading skeleton.
  const preloadContent = () => {
    ensureVocabulary();
    void import("./filter-panel-content");
  };

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger
        render={
          <Button
            variant="outline"
            onPointerEnter={preloadContent}
            onFocus={preloadContent}
            className="min-h-11 shrink-0 rounded-[2px] border-border-soft font-mono text-[0.75rem] uppercase tracking-[0.14em]"
          />
        }
      >
        <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
        Filters
        {facetCount > 0 && (
          <span className="font-mono text-[0.75rem] text-signal">{facetCount}</span>
        )}
      </SheetTrigger>
      <SheetContent
        side="right"
        showCloseButton={false}
        aria-labelledby="filter-sheet-title"
        className="open:flex h-dvh w-full! max-w-none! flex-col overflow-hidden overscroll-contain bg-background sm:w-[min(30rem,100vw)]! md:w-[min(32rem,100vw)]!"
      >
        <SheetHeader className="shrink-0 flex-row items-center justify-between gap-2 border-b border-border-soft/60 text-left">
          <SheetTitle id="filter-sheet-title" className="font-serif text-xl font-normal">
            Filters
          </SheetTitle>
          <div className="flex items-center gap-1">
            {facetCount > 0 && (
              <button
                type="button"
                onClick={clearAll}
                className="inline-flex min-h-11 items-center rounded-[2px] px-2 font-mono text-[0.75rem] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground focus-ring"
              >
                Reset all
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close filters"
              className="flex size-11 items-center justify-center rounded-[2px] text-muted-foreground transition-colors hover:bg-surface-1 hover:text-foreground focus-ring"
            >
              <XIcon className="size-4" aria-hidden="true" />
            </button>
          </div>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-signal/60">
          {panelRequested ? (
            <FilterPanelContent
              tags={vocabulary?.tags ?? EMPTY_VOCABULARY.tags}
              providers={vocabulary?.providers ?? EMPTY_VOCABULARY.providers}
              vocabularyLoading={vocabularyLoading}
              collection={collection}
              mediaType={mediaType}
              state={state}
              actions={actions}
            />
          ) : null}
        </div>
        <SheetFooter className="flex shrink-0 flex-row items-center gap-3 border-t border-border-soft/60 bg-surface-1/50 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
          <span
            className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
            aria-live="polite"
          >
            {facetCount} active
          </span>
          <Button
            type="button"
            onClick={() => setOpen(false)}
            className="min-h-11 flex-1 rounded-[2px] font-mono text-[0.8125rem] uppercase tracking-[0.14em]"
          >
            Show results
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
