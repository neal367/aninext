import { CollectionPage } from "@/features/anime/components/browse/collection-page";
import { getCollectionMetadata } from "@/features/anime/lib/collection-config";

import type { Metadata } from "next";

export function generateMetadata(): Metadata {
  return getCollectionMetadata("top100", "MANGA");
}

export default function MangaCollectionPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return <CollectionPage collection="top100" mediaType="MANGA" searchParams={searchParams} />;
}
