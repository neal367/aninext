import { RevealSuspense } from "@/components/ui/crossfade";
import { BrowsePageResults } from "@/features/anime/components/browse/browse-page-shell";
import { MediaGridSkeleton } from "@/features/anime/components/shared/media-grid";
import { parseFilters } from "@/features/anime/lib/parse-filters";

import type { BrowseCollection, MediaType } from "@/features/anime/types/anime";

export function CollectionPage({
  collection,
  searchParams,
  mediaType = "ANIME",
}: {
  collection: BrowseCollection;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
  mediaType?: MediaType;
}) {
  return (
    <RevealSuspense fallback={<MediaGridSkeleton count={20} />}>
      {searchParams.then((sp) => (
        <BrowsePageResults
          collection={collection}
          filters={parseFilters(sp)}
          mediaType={mediaType}
        />
      ))}
    </RevealSuspense>
  );
}
