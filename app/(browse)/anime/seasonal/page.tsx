import { Suspense } from "react";

import {
  CollectionRoutePage,
  CollectionRouteSkeleton,
} from "@/features/anime/components/browse/collection-route";
import { getCollectionMetadata } from "@/features/anime/lib/collection-config";

import type { Metadata } from "next";

export const metadata: Metadata = getCollectionMetadata("seasonal", "ANIME");

export default function AnimeSeasonalPage({ searchParams }: PageProps<"/anime/seasonal">) {
  return (
    <Suspense fallback={<CollectionRouteSkeleton />}>
      <CollectionRoutePage collection="seasonal" mediaType="ANIME" searchParams={searchParams} />
    </Suspense>
  );
}
