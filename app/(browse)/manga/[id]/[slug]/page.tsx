import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ErrorBoundary } from "@/components/ui/error-boundary";
import { mediaMetadata } from "@/features/anime/anime-metadata";
import {
  MangaDetailBot,
  MangaDetailSkeleton,
} from "@/features/anime/components/detail/manga-detail";
import { MangaHeroSection, MangaHeroSkeleton } from "@/features/anime/components/detail/manga-hero";
import {
  MediaSubpageSkeleton,
  MediaSubpageView,
} from "@/features/anime/components/detail/media-subpage";
import { parseEntityId } from "@/features/anime/lib/entity";
import {
  isReservedMediaSubpage,
  mediaSubpageSuffix,
  parseMediaSubpage,
} from "@/features/anime/lib/media-subpages";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/manga/[id]/[slug]">, "params">): Promise<Metadata> {
  const { id, slug } = await params;
  const mediaId = parseEntityId(id);
  if (mediaId === null) notFound();
  const subpage = parseMediaSubpage(slug, "MANGA");
  if (subpage) return mediaMetadata(mediaId, "MANGA", mediaSubpageSuffix("MANGA", subpage));
  if (isReservedMediaSubpage(slug)) notFound();
  return mediaMetadata(mediaId, "MANGA");
}

/**
 * Manga mirror of the anime slug route: readable title slugs and the existing
 * cast/franchise/reviews subpages share this one segment. `episodes` stays a
 * 404 on manga rather than silently rendering the detail page.
 */
export default function MangaDetailSlugPage({
  params,
  searchParams,
}: PageProps<"/manga/[id]/[slug]">) {
  return (
    <Suspense fallback={<MediaSubpageSkeleton />}>
      {Promise.all([params, searchParams]).then(([{ id, slug }, sp]) => {
        const mediaId = parseEntityId(id);
        if (mediaId === null) notFound();
        const subpage = parseMediaSubpage(slug, "MANGA");
        if (subpage) {
          return (
            <MediaSubpageView
              mediaId={mediaId}
              mediaType="MANGA"
              section={subpage}
              searchParams={sp}
            />
          );
        }
        if (isReservedMediaSubpage(slug)) notFound();

        return (
          <>
            <ErrorBoundary title="Manga details failed to load">
              <Suspense fallback={<MangaHeroSkeleton />}>
                <MangaHeroSection id={mediaId} />
              </Suspense>
            </ErrorBoundary>
            <ErrorBoundary title="Manga sections failed to load">
              <Suspense fallback={<MangaDetailSkeleton />}>
                <MangaDetailBot id={mediaId} />
              </Suspense>
            </ErrorBoundary>
          </>
        );
      })}
    </Suspense>
  );
}
