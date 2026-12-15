import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  MediaReviewsSection,
  MediaReviewsSkeleton,
} from "@/features/anime/components/community/media-reviews";
import {
  FranchiseSection,
  FranchiseSkeleton,
} from "@/features/anime/components/detail/franchise-timeline";
import { MediaCastSection, MediaCastSkeleton } from "@/features/anime/components/detail/media-cast";
import {
  MediaEpisodesSection,
  MediaEpisodesSkeleton,
} from "@/features/anime/components/detail/media-episodes";
import { parsePageParam } from "@/lib/page-params";

import type { MediaSubpage } from "@/features/anime/lib/media-subpages";
import type { MediaReviewSort, MediaType } from "@/features/anime/types/anime";

export type SubpageSearchParams = Record<string, string | string[] | undefined>;

function parseReviewSort(value: string | string[] | undefined): MediaReviewSort {
  return value === "newest" || value === "score" ? value : "rating";
}

/** One nested subpage body for `/anime/[id]/[slug]` or `/manga/[id]/[slug]` (reserved section words). */
export function MediaSubpageView({
  mediaId,
  mediaType,
  section,
  searchParams,
}: {
  mediaId: number;
  mediaType: MediaType;
  section: MediaSubpage;
  searchParams: SubpageSearchParams;
}) {
  switch (section) {
    case "cast":
      return (
        <PageTransition>
          <ErrorBoundary title="Cast failed to load">
            <RevealSuspense fallback={<MediaCastSkeleton />}>
              <MediaCastSection
                id={mediaId}
                mediaType={mediaType}
                page={parsePageParam(searchParams["page"], 100)}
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
          <ErrorBoundary
            title={
              mediaType === "MANGA" ? "Manga franchise failed to load" : "Franchise failed to load"
            }
          >
            <RevealSuspense fallback={<FranchiseSkeleton />}>
              <FranchiseSection
                id={mediaId}
                mediaType={mediaType}
                includeAll={searchParams["all"] === "1"}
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
                mediaType={mediaType}
                page={parsePageParam(searchParams["page"], 100)}
                sort={parseReviewSort(searchParams["sort"])}
              />
            </RevealSuspense>
          </ErrorBoundary>
        </PageTransition>
      );
  }
}

/** Neutral shell fallback while the dynamic `[slug]` param streams in. */
export function MediaSubpageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="flex items-center gap-4">
        <div className="shimmer h-20 w-14 shrink-0 rounded-[2px]" />
        <div className="min-w-0 flex-1 space-y-3">
          <div className="shimmer h-3 w-24 rounded-[2px]" />
          <div className="shimmer h-10 w-2/3 rounded-[2px]" />
        </div>
      </div>
      <div className="mt-10 grid grid-cols-1 gap-x-10 gap-y-3 sm:grid-cols-2">
        {Array.from({ length: 10 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 py-3">
            <div className="shimmer h-16 w-12 shrink-0 rounded-[2px]" />
            <div className="flex-1 space-y-2">
              <div className="shimmer h-3.5 w-3/4 rounded-[2px]" />
              <div className="shimmer h-2.5 w-1/3 rounded-[2px]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
