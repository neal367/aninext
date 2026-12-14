import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { mediaMetadata } from "@/features/anime/anime-metadata";
import {
  MediaReviewsSection,
  MediaReviewsSkeleton,
} from "@/features/anime/components/community/media-reviews";
import { parseEntityId } from "@/features/anime/lib/entity";
import { parsePageParam } from "@/lib/page-params";

import type { MediaReviewSort } from "@/features/anime/types/anime";
import type { Metadata } from "next";

function parseSort(value: string | string[] | undefined): MediaReviewSort {
  return value === "newest" || value === "score" ? value : "rating";
}

export async function generateMetadata({
  params,
}: Pick<PageProps<"/manga/[id]/reviews">, "params">): Promise<Metadata> {
  const { id } = await params;
  const mangaId = parseEntityId(id);
  return mangaId === null
    ? {}
    : mediaMetadata(mangaId, "MANGA", {
        label: "reviews",
        path: "/reviews",
        description: (title) => `Community reviews of ${title}.`,
      });
}

export default function MangaReviewsPage({
  params,
  searchParams,
}: PageProps<"/manga/[id]/reviews">) {
  return (
    <PageTransition>
      <ErrorBoundary title="Reviews failed to load">
        <RevealSuspense fallback={<MediaReviewsSkeleton />}>
          {Promise.all([params, searchParams]).then(([{ id }, sp]) => (
            <MediaReviewsSection
              id={parseEntityId(id)}
              mediaType="MANGA"
              page={parsePageParam(sp["page"], 100)}
              sort={parseSort(sp["sort"])}
            />
          ))}
        </RevealSuspense>
      </ErrorBoundary>
    </PageTransition>
  );
}
