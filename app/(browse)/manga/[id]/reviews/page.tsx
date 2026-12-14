import { Suspense } from "react";

import { ErrorBoundary } from "@/components/ui/error-boundary";
import { getMangaPageBatch } from "@/features/anime/anime-queries";
import {
  MediaReviewsSection,
  MediaReviewsSkeleton,
} from "@/features/anime/components/community/media-reviews";
import { parseEntityId } from "@/features/anime/lib/entity";
import { getMediaTitle } from "@/features/anime/lib/media-helpers";

import type { MediaReviewSort } from "@/features/anime/types/anime";
import type { Metadata } from "next";

function parsePage(value: string | string[] | undefined): number {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return 1;
  const page = Number(value);
  if (!Number.isSafeInteger(page) || page <= 0) return 1;
  return Math.min(page, 100);
}

function parseSort(value: string | string[] | undefined): MediaReviewSort {
  return value === "newest" || value === "score" ? value : "rating";
}

export async function generateMetadata({
  params,
}: Pick<PageProps<"/manga/[id]/reviews">, "params">): Promise<Metadata> {
  const { id } = await params;
  const mangaId = parseEntityId(id);
  if (mangaId === null) return {};

  try {
    const { media } = await getMangaPageBatch(mangaId);
    if (!media) return {};
    const title = getMediaTitle(media);
    return {
      title: `${title} reviews`,
      description: `Community reviews of ${title}.`,
      alternates: { canonical: `/manga/${mangaId}/reviews` },
    };
  } catch {
    return {};
  }
}

export default function MangaReviewsPage({
  params,
  searchParams,
}: PageProps<"/manga/[id]/reviews">) {
  return (
    <ErrorBoundary title="Reviews failed to load">
      <Suspense fallback={<MediaReviewsSkeleton />}>
        {Promise.all([params, searchParams]).then(([{ id }, sp]) => (
          <MediaReviewsSection
            id={parseEntityId(id)}
            mediaType="MANGA"
            page={parsePage(sp["page"])}
            sort={parseSort(sp["sort"])}
          />
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
