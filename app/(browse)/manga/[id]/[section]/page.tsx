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
}: Pick<PageProps<"/manga/[id]/[section]">, "params">): Promise<Metadata> {
  const { id, section } = await params;
  const mediaId = parseEntityId(id);
  const subpage = parseMediaSubpage(section, "MANGA");
  if (mediaId === null || !subpage) return {};
  return mediaMetadata(mediaId, "MANGA", mediaSubpageSuffix("MANGA", subpage));
}

export default function MangaSubpagePage({
  params,
  searchParams,
}: PageProps<"/manga/[id]/[section]">) {
  return (
    <Suspense fallback={<MediaSubpageSkeleton />}>
      {Promise.all([params, searchParams]).then(([{ id, section }, sp]) => {
        const mediaId = parseEntityId(id);
        const subpage = parseMediaSubpage(section, "MANGA");
        if (mediaId === null || !subpage) notFound();
        return (
          <MediaSubpageView
            mediaId={mediaId}
            mediaType="MANGA"
            section={subpage}
            searchParams={sp}
          />
        );
      })}
    </Suspense>
  );
}
