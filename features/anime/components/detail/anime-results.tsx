import { JsonLd } from "@/components/ui/json-ld";
import { renderBrowsePage } from "@/features/anime/components/browse/browse-page-action";
import { buildFilterHash } from "@/features/anime/lib/filter-core";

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
  const { jsonLd, ...initialPage } = firstPage;
  const listJsonLd =
    jsonLd && jsonLdName && jsonLdUrl ? { ...jsonLd, name: jsonLdName, url: jsonLdUrl } : jsonLd;

  return (
    <>
      {listJsonLd ? <JsonLd data={listJsonLd} /> : null}
      <BrowsePaginator
        key={buildFilterHash(filters)}
        initialPage={Promise.resolve(initialPage)}
        collection={collection}
        filters={filters}
        mediaType={mediaType}
        pageSize={pageSize}
        skeleton={<MediaGridSkeleton count={pageSize} />}
        emptyComponent={getEmptyComponent(collection, filters)}
      />
    </>
  );
}

function getEmptyComponent(collection: BrowseCollection, filters: AnimeFilters) {
  if (filters.search) {
    return <EmptySearch />;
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
    return <EmptyFilters />;
  }
  if (collection === "upcoming") {
    return <EmptyUpcoming />;
  }
  return <EmptySearch />;
}
