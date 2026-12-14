import { CollectionPage } from "@/features/anime/components/browse/collection-page";
import { getCollectionMetadata } from "@/features/anime/lib/collection-config";

import type { Metadata } from "next";

export function generateMetadata(): Metadata {
  return getCollectionMetadata("upcoming", "MANGA");
}

export default function MangaCollectionPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return <CollectionPage collection="upcoming" mediaType="MANGA" searchParams={searchParams} />;
}
