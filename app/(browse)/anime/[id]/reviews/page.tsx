import { Suspense } from "react";

import { ErrorBoundary } from "@/components/ui/error-boundary";
import { getAnimePageBatch } from "@/features/anime/anime-queries";
import {
  MediaReviewsSection,
  MediaReviewsSkeleton,
} from "@/features/anime/components/community/media-reviews";
import { parseEntityId } from "@/features/anime/lib/entity";
import { getMediaTitle } from "@/features/anime/lib/media-helpers";
import { parsePageParam } from "@/lib/page-params";

import type { MediaReviewSort } from "@/features/anime/types/anime";
import type { Metadata } from "next";

function parseSort(value: string | string[] | undefined): MediaReviewSort {
  return value === "newest" || value === "score" ? value : "rating";
}

export async function generateMetadata({
  params,
}: Pick<PageProps<"/anime/[id]/reviews">, "params">): Promise<Metadata> {
  const { id } = await params;
  const animeId = parseEntityId(id);
  if (animeId === null) return {};

  try {
    const { media } = await getAnimePageBatch(animeId);
    if (!media) return {};
    const title = getMediaTitle(media);
    return {
      title: `${title} reviews`,
      description: `Community reviews of ${title}.`,
      alternates: { canonical: `/anime/${animeId}/reviews` },
    };
  } catch {
    return {};
  }
}

export default function AnimeReviewsPage({
  params,
  searchParams,
}: PageProps<"/anime/[id]/reviews">) {
  return (
    <ErrorBoundary title="Reviews failed to load">
      <Suspense fallback={<MediaReviewsSkeleton />}>
        {Promise.all([params, searchParams]).then(([{ id }, sp]) => (
          <MediaReviewsSection
            id={parseEntityId(id)}
            mediaType="ANIME"
            page={parsePageParam(sp["page"], 100)}
            sort={parseSort(sp["sort"])}
          />
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
