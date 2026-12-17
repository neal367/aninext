import { Suspense } from "react";

import {
  CollectionRoutePage,
  CollectionRouteSkeleton,
} from "@/features/anime/components/browse/collection-route";
import { getCollectionMetadata } from "@/features/anime/lib/collection-config";

import type { Metadata } from "next";

export const metadata: Metadata = getCollectionMetadata("alltimepopular", "ANIME");

export default function AnimeAllTimePopularPage({
  searchParams,
}: PageProps<"/anime/alltimepopular">) {
  return (
    <Suspense fallback={<CollectionRouteSkeleton />}>
      <CollectionRoutePage
        collection="alltimepopular"
        mediaType="ANIME"
        searchParams={searchParams}
      />
    </Suspense>
  );
}
