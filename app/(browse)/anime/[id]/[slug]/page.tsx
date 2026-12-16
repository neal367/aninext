import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ErrorBoundary } from "@/components/ui/error-boundary";
import { mediaMetadata } from "@/features/anime/anime-metadata";
import {
  AnimeDetailBot,
  AnimeDetailSkeleton,
} from "@/features/anime/components/detail/anime-detail";
import { AnimeHeroSection, AnimeHeroSkeleton } from "@/features/anime/components/detail/anime-hero";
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
}: Pick<PageProps<"/anime/[id]/[slug]">, "params">): Promise<Metadata> {
  const { id, slug } = await params;
  const mediaId = parseEntityId(id);
  if (mediaId === null) notFound();
  const subpage = parseMediaSubpage(slug, "ANIME");
  if (subpage) return mediaMetadata(mediaId, "ANIME", mediaSubpageSuffix("ANIME", subpage));
  if (isReservedMediaSubpage(slug)) notFound();
  return mediaMetadata(mediaId, "ANIME");
}

/**
 * One dynamic segment after the id serves both readable detail slugs
 * (`/anime/21/one-piece`) and the existing subpage URLs (`/anime/21/cast`).
 * Reserved subpage words keep their subpage meaning; everything else is the
 * cosmetic title slug, with the numeric id remaining the identity.
 */
export default function AnimeDetailSlugPage({
  params,
  searchParams,
}: PageProps<"/anime/[id]/[slug]">) {
  return (
    <Suspense fallback={<MediaSubpageSkeleton />}>
      {Promise.all([params, searchParams]).then(([{ id, slug }, sp]) => {
        const mediaId = parseEntityId(id);
        if (mediaId === null) notFound();
        const subpage = parseMediaSubpage(slug, "ANIME");
        if (subpage) {
          return (
            <MediaSubpageView
              mediaId={mediaId}
              mediaType="ANIME"
              section={subpage}
              searchParams={sp}
            />
          );
        }
        if (isReservedMediaSubpage(slug)) notFound();

        return (
          <>
            <ErrorBoundary title="Anime details failed to load">
              <Suspense fallback={<AnimeHeroSkeleton />}>
                <AnimeHeroSection id={mediaId} />
              </Suspense>
            </ErrorBoundary>
            <ErrorBoundary title="Anime sections failed to load">
              <Suspense fallback={<AnimeDetailSkeleton />}>
                <AnimeDetailBot id={mediaId} />
              </Suspense>
            </ErrorBoundary>
          </>
        );
      })}
    </Suspense>
  );
}
