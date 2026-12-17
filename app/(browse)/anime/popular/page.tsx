import { Suspense } from "react";

import {
  CollectionRoutePage,
  CollectionRouteSkeleton,
} from "@/features/anime/components/browse/collection-route";
import { getCollectionMetadata } from "@/features/anime/lib/collection-config";

import type { Metadata } from "next";

export const metadata: Metadata = getCollectionMetadata("popular", "ANIME");

export default function AnimePopularPage({ searchParams }: PageProps<"/anime/popular">) {
  return (
    <Suspense fallback={<CollectionRouteSkeleton />}>
      <CollectionRoutePage collection="popular" mediaType="ANIME" searchParams={searchParams} />
    </Suspense>
  );
}
