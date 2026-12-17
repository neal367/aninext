import { Suspense } from "react";

import {
  CollectionRoutePage,
  CollectionRouteSkeleton,
} from "@/features/anime/components/browse/collection-route";
import { getCollectionMetadata } from "@/features/anime/lib/collection-config";

import type { Metadata } from "next";

export const metadata: Metadata = getCollectionMetadata("upcoming", "MANGA");

export default function MangaUpcomingPage({ searchParams }: PageProps<"/manga/upcoming">) {
  return (
    <Suspense fallback={<CollectionRouteSkeleton />}>
      <CollectionRoutePage collection="upcoming" mediaType="MANGA" searchParams={searchParams} />
    </Suspense>
  );
}
