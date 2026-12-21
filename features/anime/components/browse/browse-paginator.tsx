"use client";

import { Suspense, use, useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import {
  renderBrowsePage,
  type BrowsePage,
} from "@/features/anime/components/browse/browse-page-action";
import { BrowsePageRail } from "@/features/anime/components/browse/browse-page-rail";
import { InfiniteScrollSentinel } from "@/features/anime/components/browse/infinite-scroll-sentinel";
import { ResultsGrid } from "@/features/anime/components/browse/results-grid";
import { MediaGridSkeletonItems } from "@/features/anime/components/shared/media-grid";
import { useBrowseRestore } from "@/features/anime/hooks/use-browse-restore";
import { useInfiniteScroll } from "@/features/anime/hooks/use-infinite-scroll";
import {
  browseStateKey,
  pruneBrowseState,
  readRestoreTarget,
  writeBrowseState,
} from "@/features/anime/lib/browse-session";
import { buildFilterHash } from "@/features/anime/lib/filter-core";

import type { AnimeFilters, BrowseCollection, MediaType } from "@/features/anime/types/anime";

/**
 * Infinite-scroll results for a browse collection.
 *
 * The pieces this composes each own one concern:
 *   - `useInfiniteScroll` — cursor, cooldown, retry, error
 *   - `useBrowseRestore`  — refilling a previous visit's depth
 *   - `browse-session`    — persistence of depth and scroll
 *   - `BrowsePageRail` / `InfiniteScrollSentinel` / `ResultsGrid` — the three surfaces
 *
 * What stays here is the wiring between them.
 */
export function BrowsePaginator({
  initialPage,
  collection,
  filters,
  skeleton,
  pageSize,
  emptyComponent,
  mediaType = "ANIME",
}: {
  initialPage: Promise<BrowsePage>;
  collection: BrowseCollection;
  filters: AnimeFilters;
  skeleton: ReactNode;
  pageSize: number;
  emptyComponent: ReactNode;
  mediaType?: MediaType;
}) {
  // router.refresh() keeps this client boundary mounted but hands it a new
  // server page. Remount the stateful content so page 1, hasMore and in-flight
  // request caches all restart from that page instead of showing the old list.
  const [seenPage, setSeenPage] = useState(initialPage);
  const [generation, setGeneration] = useState(0);
  if (seenPage !== initialPage) {
    setSeenPage(initialPage);
    setGeneration((value) => value + 1);
  }
  // Plain Suspense, not RevealSuspense: infinite scroll appends a page at a
  // time, and starting a View Transition for each appended page took a fresh
  // snapshot of the named sticky header, dropping its backdrop blur for a beat.
  return (
    <Suspense fallback={skeleton}>
      <BrowsePaginatorContent
        key={generation}
        initialPage={initialPage}
        collection={collection}
        filters={filters}
        pageSize={pageSize}
        emptyComponent={emptyComponent}
        mediaType={mediaType}
      />
    </Suspense>
  );
}

function BrowsePaginatorContent({
  initialPage,
  collection,
  filters,
  pageSize,
  emptyComponent,
  mediaType,
}: {
  initialPage: Promise<BrowsePage>;
  collection: BrowseCollection;
  filters: AnimeFilters;
  pageSize: number;
  emptyComponent: ReactNode;
  mediaType: MediaType;
}) {
  "use memo";
  const initialResult = use(initialPage);
  const [pages, setPages] = useState<Promise<BrowsePage>[]>(() => [initialPage]);
  // Grows monotonically instead of freezing the first page's verdict: a later
  // page that *does* arrive with items has to keep the sentinel mounted, and a
  // filtered-empty first page must not wedge infinite scroll for the rest of
  // the session.
  const [hasItems, setHasItems] = useState(initialResult.hasItems);
  // One request per page, shared by both loaders: the sentinel's `loadMore`
  // and the restore chain can ask for the same page while restore is still
  // filling it. The old Set-guard ran *after* the await, so the duplicate was
  // discarded but the Server Function call still went out.
  const pageRequestsRef = useRef(new Map<number, Promise<BrowsePage>>([[1, initialPage]]));
  const gridRef = useRef<HTMLDivElement>(null);

  const storageKey = browseStateKey(
    mediaType === "MANGA" ? `manga:${collection}` : collection,
    buildFilterHash(filters),
  );

  // Restore target reads straight from storage on first render — no mount
  // effect (SSR/prerender has no sessionStorage, so it resolves to null).
  // Keyed by collection + filters, so a filter change starts fresh at page 1.
  //
  // Read in an effect, not in useState's initializer. A back-navigation restores
  // this route from the client cache rather than remounting it, so an
  // initializer that ran only on the first visit would hand the restore path the
  // empty target it computed then (null/0) — the position was saved correctly in
  // storage and then never read. An effect runs on every mount of the *screen*,
  // including a restore, and reads the freshest entry.
  const [restoreTarget, setRestoreTarget] = useState<{
    pages: number | null;
    scrollY: number;
  } | null>(null);

  useEffect(() => {
    setRestoreTarget(readRestoreTarget(storageKey));
  }, [storageKey]);

  // Bound the persisted map once this component's key exists (nothing is
  // persisted during SSR/prerender, so there is nothing to prune there).
  useEffect(() => {
    if (typeof window === "undefined") return;
    pruneBrowseState(storageKey);
  }, [storageKey]);

  const loadPage = useCallback(
    (page: number) => {
      const cached = pageRequestsRef.current.get(page);
      if (cached) return cached;

      const request = renderBrowsePage(collection, filters, page, pageSize, mediaType).then(
        (result) => {
          setPages((prev) => [...prev, Promise.resolve(result)]);
          if (result.hasItems) setHasItems(true);
          // Persist depth as it grows; pages load sequentially, so page number
          // is the count.
          writeBrowseState(storageKey, { n: page });
          return result;
        },
        (error: unknown) => {
          // A failed page stays retryable instead of being cached as rejected.
          pageRequestsRef.current.delete(page);
          throw error;
        },
      );
      pageRequestsRef.current.set(page, request);
      return request;
    },
    [collection, filters, pageSize, storageKey, mediaType],
  );

  const { isPending, hasMore, error, loadMore, retry, syncPage, setHasMore } = useInfiniteScroll(
    loadPage,
    {
      initialHasMore: initialResult.hasMore,
      ...(collection === "top100" ? { maxItems: 100, itemsPerPage: pageSize } : {}),
    },
  );

  useBrowseRestore({
    targetPages: restoreTarget?.pages ?? null,
    scrollY: restoreTarget?.scrollY ?? 0,
    loadedPages: pages.length,
    hasMore,
    loadPage,
    setHasMore,
    syncPage,
  });

  const pageSkeleton = <MediaGridSkeletonItems count={pageSize} />;
  const noun = mediaType === "MANGA" ? "manga" : "anime";
  const nounTitle = mediaType === "MANGA" ? "Manga" : "Anime";

  return (
    <>
      <ResultsGrid containerRef={gridRef} storageKey={storageKey} label={`${nounTitle} results`}>
        {pages.map((page, index) => (
          <Suspense key={index} fallback={pageSkeleton}>
            <PageContent page={page} />
          </Suspense>
        ))}
      </ResultsGrid>
      <BrowsePageRail pages={pages} containerRef={gridRef} />
      {!hasItems ? (
        emptyComponent
      ) : hasMore ? (
        <InfiniteScrollSentinel
          onLoadMore={loadMore}
          onRetry={retry}
          isLoading={isPending}
          error={error}
          noun={noun}
        />
      ) : (
        <p className="py-8 text-center font-mono text-[0.8125rem] uppercase tracking-[0.14em] text-muted-foreground">
          End of results
        </p>
      )}
    </>
  );
}

function PageContent({ page }: { page: Promise<BrowsePage> }) {
  "use memo";
  const result = use(page);
  return <>{result.node}</>;
}
