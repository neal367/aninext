import { getBrowseVocabulary, type BrowseVocabulary } from "@/features/anime/anime-queries";
import { ActiveFilters } from "@/features/anime/components/browse/active-filters";
import { CollectionNav } from "@/features/anime/components/browse/collection-nav";
import { AnimeResults } from "@/features/anime/components/detail/anime-results";
import { MediaGridSkeleton } from "@/features/anime/components/shared/media-grid";
import { getCollectionDisplayConfig } from "@/features/anime/lib/collection-config";
import { safeRead } from "@/features/anime/lib/safe-read";

import { BrowseToolbar } from "./browse-toolbar";

import type { AnimeFilters, BrowseCollection, MediaType } from "@/features/anime/types/anime";

const EMPTY_VOCABULARY: BrowseVocabulary = { tags: [], providers: [] };

async function getVocabulary(): Promise<BrowseVocabulary> {
  try {
    const result = await safeRead(() => getBrowseVocabulary());
    return "data" in result ? result.data : EMPTY_VOCABULARY;
  } catch {
    // A failed cache read must not take down the whole browse route; tags and
    // providers are optional facets.
    return EMPTY_VOCABULARY;
  }
}

/** Static collection chrome; the page supplies its own Suspense-wrapped results. */
export function CollectionPageShell({
  collection,
  mediaType = "ANIME",
  toolbar,
  results,
}: {
  collection: BrowseCollection;
  mediaType?: MediaType;
  toolbar: React.ReactNode;
  results: React.ReactNode;
}) {
  const config = getCollectionDisplayConfig(collection, mediaType);

  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <header>
        <h1 className="display text-[clamp(2.4rem,6vw,4rem)]">{config.pageHeading}</h1>
        <div className="mt-5 sm:mt-6">
          <CollectionNav activeCollection={collection} mediaType={mediaType} />
        </div>
      </header>

      {toolbar}
      <div className="mt-8 min-w-0">{results}</div>
    </div>
  );
}

/**
 * Owns the URL-driven toolbar. The filter panel loads its optional tag and
 * provider vocabulary only when it opens, so this no longer resolves the
 * vocabulary during the initial browse render.
 */
export function CollectionToolbar({
  collection,
  mediaType = "ANIME",
}: {
  collection: BrowseCollection;
  mediaType?: MediaType;
}) {
  return <BrowseToolbar collection={collection} mediaType={mediaType} />;
}

/** Active filters plus the result grid. The page owns the Suspense/error boundary. */
export async function BrowsePageResults({
  collection,
  filters,
  mediaType = "ANIME",
}: {
  collection: BrowseCollection;
  filters: AnimeFilters;
  mediaType?: MediaType;
}) {
  // Resolve the provider display name for its chip; the source list is a
  // single static-cached read shared with the toolbar. A failure only costs
  // the chip label, never the results.
  const providers = filters.provider !== undefined ? (await getVocabulary()).providers : [];
  const providerLabel = providers.find((p) => p.id === filters.provider)?.site;
  return (
    <>
      <ActiveFilters filters={filters} providerLabel={providerLabel} />
      <AnimeResults collection={collection} filters={filters} mediaType={mediaType} />
    </>
  );
}

/** Instant shell fallback for the legacy dynamic collection route. */
export function CollectionPageShellSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="shimmer h-14 w-52 rounded-[2px]" />
      <div className="mt-6 flex gap-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="shimmer h-4 w-16 rounded-[2px]" />
        ))}
      </div>
      <div className="mt-10">
        <MediaGridSkeleton count={25} />
      </div>
    </div>
  );
}
