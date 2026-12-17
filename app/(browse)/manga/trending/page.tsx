import { Suspense } from "react";

import {
  CollectionRoutePage,
  CollectionRouteSkeleton,
} from "@/features/anime/components/browse/collection-route";
import { getCollectionMetadata } from "@/features/anime/lib/collection-config";

import type { Metadata } from "next";

export const metadata: Metadata = getCollectionMetadata("trending", "MANGA");

export default function MangaTrendingPage({ searchParams }: PageProps<"/manga/trending">) {
  return (
    <Suspense fallback={<CollectionRouteSkeleton />}>
      <CollectionRoutePage collection="trending" mediaType="MANGA" searchParams={searchParams} />
    </Suspense>
  );
}
