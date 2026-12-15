import { notFound } from "next/navigation";
import { Suspense } from "react";

import { mediaMetadata } from "@/features/anime/anime-metadata";
import {
  MediaSubpageSkeleton,
  MediaSubpageView,
} from "@/features/anime/components/detail/media-subpage";
import { parseEntityId } from "@/features/anime/lib/entity";
import { mediaSubpageSuffix, parseMediaSubpage } from "@/features/anime/lib/media-subpages";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/anime/[id]/[section]">, "params">): Promise<Metadata> {
  const { id, section } = await params;
  const mediaId = parseEntityId(id);
  const subpage = parseMediaSubpage(section, "ANIME");
  if (mediaId === null || !subpage) return {};
  return mediaMetadata(mediaId, "ANIME", mediaSubpageSuffix("ANIME", subpage));
}

export default function AnimeSubpagePage({
  params,
  searchParams,
}: PageProps<"/anime/[id]/[section]">) {
  return (
    <Suspense fallback={<MediaSubpageSkeleton />}>
      {Promise.all([params, searchParams]).then(([{ id, section }, sp]) => {
        const mediaId = parseEntityId(id);
        const subpage = parseMediaSubpage(section, "ANIME");
        if (mediaId === null || !subpage) notFound();
        return (
          <MediaSubpageView
            mediaId={mediaId}
            mediaType="ANIME"
            section={subpage}
            searchParams={sp}
          />
        );
      })}
    </Suspense>
  );
}
