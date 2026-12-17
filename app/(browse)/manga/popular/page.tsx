import { Suspense } from "react";

import {
  CollectionRoutePage,
  CollectionRouteSkeleton,
} from "@/features/anime/components/browse/collection-route";
import { getCollectionMetadata } from "@/features/anime/lib/collection-config";

import type { Metadata } from "next";

export const metadata: Metadata = getCollectionMetadata("popular", "MANGA");

export default function MangaPopularPage({ searchParams }: PageProps<"/manga/popular">) {
  return (
    <Suspense fallback={<CollectionRouteSkeleton />}>
      <CollectionRoutePage collection="popular" mediaType="MANGA" searchParams={searchParams} />
    </Suspense>
  );
}
