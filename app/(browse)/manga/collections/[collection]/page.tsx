import { CollectionRoutePage } from "@/features/anime/components/browse/collection-route";
import {
  getCollectionIds,
  getCollectionMetadata,
  parseCollection,
} from "@/features/anime/lib/collection-config";

import type { Metadata } from "next";

export function generateStaticParams() {
  return getCollectionIds("MANGA").map((collection) => ({ collection }));
}

export async function generateMetadata({
  params,
}: Pick<PageProps<"/manga/collections/[collection]">, "params">): Promise<Metadata> {
  const { collection } = await params;
  const parsed = parseCollection(collection, "MANGA");
  return parsed ? getCollectionMetadata(parsed, "MANGA") : {};
}

export default async function MangaCollectionPage({
  params,
  searchParams,
}: PageProps<"/manga/collections/[collection]">) {
  const { collection } = await params;
  return (
    <CollectionRoutePage collection={collection} mediaType="MANGA" searchParams={searchParams} />
  );
}
