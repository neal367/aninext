import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { mediaMetadata } from "@/features/anime/anime-metadata";
import {
  MediaReviewsSection,
  MediaReviewsSkeleton,
} from "@/features/anime/components/community/media-reviews";
import {
  FranchiseSection,
  FranchiseSkeleton,
} from "@/features/anime/components/detail/franchise-timeline";
import {
  MangaDetailBot,
  MangaDetailSkeleton,
} from "@/features/anime/components/detail/manga-detail";
import { MangaHeroSection, MangaHeroSkeleton } from "@/features/anime/components/detail/manga-hero";
import { MediaCastSection, MediaCastSkeleton } from "@/features/anime/components/detail/media-cast";
import { MediaSubpageSkeleton } from "@/features/anime/components/detail/media-subpage-skeleton";
import { parseEntityId } from "@/features/anime/lib/entity";
import {
  isReservedMediaSubpage,
  mediaSubpageSuffix,
  parseMediaReviewSort,
  parseMediaSubpage,
} from "@/features/anime/lib/media-subpages";
import { parsePageParam } from "@/lib/page-params";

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
        if (subpage === "cast") {
          return (
            <PageTransition>
              <ErrorBoundary title="Cast failed to load">
                <RevealSuspense fallback={<MediaCastSkeleton />}>
                  <MediaCastSection
                    id={mediaId}
                    mediaType="MANGA"
                    page={parsePageParam(sp["page"], 100)}
                  />
                </RevealSuspense>
              </ErrorBoundary>
            </PageTransition>
          );
        }
        if (subpage === "franchise") {
          return (
            <PageTransition>
              <ErrorBoundary title="Manga franchise failed to load">
                <RevealSuspense fallback={<FranchiseSkeleton />}>
                  <FranchiseSection id={mediaId} mediaType="MANGA" includeAll={sp["all"] === "1"} />
                </RevealSuspense>
              </ErrorBoundary>
            </PageTransition>
          );
        }
        if (subpage === "reviews") {
          return (
            <PageTransition>
              <ErrorBoundary title="Reviews failed to load">
                <RevealSuspense fallback={<MediaReviewsSkeleton />}>
                  <MediaReviewsSection
                    id={mediaId}
                    mediaType="MANGA"
                    page={parsePageParam(sp["page"], 100)}
                    sort={parseMediaReviewSort(sp["sort"])}
                  />
                </RevealSuspense>
              </ErrorBoundary>
            </PageTransition>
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
