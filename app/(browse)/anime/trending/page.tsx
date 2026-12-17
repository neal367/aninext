import { Suspense } from "react";

import {
  CollectionRoutePage,
  CollectionRouteSkeleton,
} from "@/features/anime/components/browse/collection-route";
import { getCollectionMetadata } from "@/features/anime/lib/collection-config";

import type { Metadata } from "next";

export const metadata: Metadata = getCollectionMetadata("trending", "ANIME");

export default function AnimeTrendingPage({ searchParams }: PageProps<"/anime/trending">) {
  return (
    <Suspense fallback={<CollectionRouteSkeleton />}>
      <CollectionRoutePage collection="trending" mediaType="ANIME" searchParams={searchParams} />
    </Suspense>
  );
}
