import { Suspense } from "react";

import {
  CollectionRoutePage,
  CollectionRouteSkeleton,
} from "@/features/anime/components/browse/collection-route";
import {
  getCollectionIds,
  getCollectionMetadata,
  parseCollection,
} from "@/features/anime/lib/collection-config";

import type { Metadata } from "next";

export function generateStaticParams() {
  return getCollectionIds("ANIME").map((collection) => ({ collection }));
}

export async function generateMetadata({
  params,
}: Pick<PageProps<"/anime/collections/[collection]">, "params">): Promise<Metadata> {
  const { collection } = await params;
  const parsed = parseCollection(collection, "ANIME");
  return parsed ? getCollectionMetadata(parsed, "ANIME") : {};
}

export default function AnimeCollectionPage({
  params,
  searchParams,
}: PageProps<"/anime/collections/[collection]">) {
  return (
    <Suspense fallback={<CollectionRouteSkeleton />}>
      {params.then(({ collection }) => (
        <CollectionRoutePage
          collection={collection}
          mediaType="ANIME"
          searchParams={searchParams}
        />
      ))}
    </Suspense>
  );
}
