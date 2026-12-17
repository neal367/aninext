import { Suspense } from "react";

import {
  CollectionRoutePage,
  CollectionRouteSkeleton,
} from "@/features/anime/components/browse/collection-route";
import { getCollectionMetadata } from "@/features/anime/lib/collection-config";

import type { Metadata } from "next";

export const metadata: Metadata = getCollectionMetadata("top100", "MANGA");

export default function MangaTop100Page({ searchParams }: PageProps<"/manga/top100">) {
  return (
    <Suspense fallback={<CollectionRouteSkeleton />}>
      <CollectionRoutePage collection="top100" mediaType="MANGA" searchParams={searchParams} />
    </Suspense>
  );
}
