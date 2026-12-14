import { JsonLd } from "@/components/ui/json-ld";
import { renderBrowsePage } from "@/features/anime/components/browse/browse-page-action";
import { formatCount } from "@/features/anime/lib/entity-format";
import { buildFilterHash } from "@/features/anime/lib/filter-core";
import { collectionHref } from "@/lib/routes";

import { BrowsePaginator } from "../browse/browse-paginator";
import { EmptySearch, EmptyFilters, EmptyUpcoming } from "../shared/empty-states";
import { MediaGridSkeleton } from "../shared/media-grid";

import type { AnimeFilters, BrowseCollection, MediaType } from "@/features/anime/types/anime";

const BROWSE_PAGE_SIZE = 25;
const TOP100_PAGE_SIZE = 25;

export async function AnimeResults({
  collection,
  filters,
  mediaType = "ANIME",
  jsonLdName,
  jsonLdUrl,
}: {
  collection: BrowseCollection;
  filters: AnimeFilters;
  mediaType?: MediaType;
  /** Override the collection ItemList name for a focused page such as a tag. */
  jsonLdName?: string | undefined;
  jsonLdUrl?: string | undefined;
}) {
  const pageSize = collection === "top100" ? TOP100_PAGE_SIZE : BROWSE_PAGE_SIZE;
  // Resolved here (inside the results Suspense boundary) so the ItemList is
  // emitted as server HTML. The paginator still consumes the page through
  // `use()`, just from an already-resolved promise. `jsonLd` is stripped before
  // the value crosses to the client: it is rendered below, not shipped.
  const firstPage = await renderBrowsePage(collection, filters, 1, pageSize, mediaType);
  const { jsonLd, total, ...initialPage } = firstPage;
  const listJsonLd =
    jsonLd && jsonLdName && jsonLdUrl ? { ...jsonLd, name: jsonLdName, url: jsonLdUrl } : jsonLd;

  return (
    <>
      {listJsonLd ? <JsonLd data={listJsonLd} /> : null}
      {firstPage.hasItems && total !== undefined && (
        <p
          className="mb-4 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
          aria-live="polite"
        >
          {formatCount(total)} results
          {filters.search ? (
            <>
              {" "}
              for{" "}
              <span className="normal-case tracking-normal text-foreground">
                “{filters.search}”
              </span>
            </>
          ) : null}
        </p>
      )}
      <BrowsePaginator
        key={buildFilterHash(filters)}
        initialPage={Promise.resolve(initialPage)}
        collection={collection}
        filters={filters}
        mediaType={mediaType}
        pageSize={pageSize}
        skeleton={<MediaGridSkeleton count={pageSize} />}
        emptyComponent={getEmptyComponent(collection, filters, mediaType)}
      />
    </>
  );
}

function getEmptyComponent(
  collection: BrowseCollection,
  filters: AnimeFilters,
  mediaType: MediaType,
) {
  const clearHref = collectionHref(collection, mediaType);
  if (filters.search) {
    return <EmptySearch clearHref={clearHref} />;
  }
  if (
    filters.genre?.length ||
    filters.tag?.length ||
    filters.genreExclude?.length ||
    filters.tagExclude?.length ||
    filters.format?.length ||
    filters.status?.length ||
    filters.country ||
    filters.isAdult ||
    filters.score !== undefined ||
    filters.popularity !== undefined ||
    filters.scoreMax !== undefined ||
    filters.popularityMax !== undefined ||
    filters.length ||
    filters.sources?.length ||
    filters.tagRank !== undefined ||
    filters.provider !== undefined ||
    filters.studioId !== undefined ||
    filters.characterId !== undefined ||
    filters.decade !== undefined
  ) {
    return <EmptyFilters clearHref={clearHref} />;
  }
  if (collection === "upcoming") {
    return <EmptyUpcoming />;
  }
  return <EmptySearch clearHref={clearHref} />;
}
