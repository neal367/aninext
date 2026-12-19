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
  AnimeDetailBot,
  AnimeDetailSkeleton,
} from "@/features/anime/components/detail/anime-detail";
import { AnimeHeroSection, AnimeHeroSkeleton } from "@/features/anime/components/detail/anime-hero";
import {
  FranchiseSection,
  FranchiseSkeleton,
} from "@/features/anime/components/detail/franchise-timeline";
import { MediaCastSection, MediaCastSkeleton } from "@/features/anime/components/detail/media-cast";
import {
  MediaEpisodesSection,
  MediaEpisodesSkeleton,
} from "@/features/anime/components/detail/media-episodes";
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
          switch (subpage) {
            case "cast":
              return (
                <PageTransition>
                  <ErrorBoundary title="Cast failed to load">
                    <RevealSuspense fallback={<MediaCastSkeleton />}>
                      <MediaCastSection
                        id={mediaId}
                        mediaType="ANIME"
                        page={parsePageParam(sp["page"], 100)}
                      />
                    </RevealSuspense>
                  </ErrorBoundary>
                </PageTransition>
              );
            case "episodes":
              return (
                <PageTransition>
                  <ErrorBoundary title="Episodes failed to load">
                    <RevealSuspense fallback={<MediaEpisodesSkeleton />}>
                      <MediaEpisodesSection id={mediaId} />
                    </RevealSuspense>
                  </ErrorBoundary>
                </PageTransition>
              );
            case "franchise":
              return (
                <PageTransition>
                  <ErrorBoundary title="Franchise failed to load">
                    <RevealSuspense fallback={<FranchiseSkeleton />}>
                      <FranchiseSection
                        id={mediaId}
                        mediaType="ANIME"
                        includeAll={sp["all"] === "1"}
                      />
                    </RevealSuspense>
                  </ErrorBoundary>
                </PageTransition>
              );
            case "reviews":
              return (
                <PageTransition>
                  <ErrorBoundary title="Reviews failed to load">
                    <RevealSuspense fallback={<MediaReviewsSkeleton />}>
                      <MediaReviewsSection
                        id={mediaId}
                        mediaType="ANIME"
                        page={parsePageParam(sp["page"], 100)}
                        sort={parseMediaReviewSort(sp["sort"])}
                      />
                    </RevealSuspense>
                  </ErrorBoundary>
                </PageTransition>
              );
          }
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
