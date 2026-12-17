import { Suspense } from "react";

import {
  CollectionRoutePage,
  CollectionRouteSkeleton,
} from "@/features/anime/components/browse/collection-route";
import { getCollectionMetadata } from "@/features/anime/lib/collection-config";

import type { Metadata } from "next";

export const metadata: Metadata = getCollectionMetadata("newest", "MANGA");

export default function MangaNewestPage({ searchParams }: PageProps<"/manga/newest">) {
  return (
    <Suspense fallback={<CollectionRouteSkeleton />}>
      <CollectionRoutePage collection="newest" mediaType="MANGA" searchParams={searchParams} />
    </Suspense>
  );
}
