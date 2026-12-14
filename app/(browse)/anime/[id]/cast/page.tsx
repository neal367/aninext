import { Suspense } from "react";

import { ErrorBoundary } from "@/components/ui/error-boundary";
import { getAnimePageBatch } from "@/features/anime/anime-queries";
import { MediaCastSection, MediaCastSkeleton } from "@/features/anime/components/detail/media-cast";
import { parseEntityId } from "@/features/anime/lib/entity";
import { getMediaTitle } from "@/features/anime/lib/media-helpers";

import type { Metadata } from "next";

function parsePage(value: string | string[] | undefined): number {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return 1;
  const page = Number(value);
  if (!Number.isSafeInteger(page) || page <= 0) return 1;
  return Math.min(page, 100);
}

export async function generateMetadata({
  params,
}: Pick<PageProps<"/anime/[id]/cast">, "params">): Promise<Metadata> {
  const { id } = await params;
  const animeId = parseEntityId(id);
  if (animeId === null) return {};

  try {
    const { media } = await getAnimePageBatch(animeId);
    if (!media) return {};
    const title = getMediaTitle(media);
    return {
      title: `${title} cast`,
      description: `Characters and voice actors of ${title}.`,
      alternates: { canonical: `/anime/${animeId}/cast` },
    };
  } catch {
    return {};
  }
}

export default function AnimeCastPage({ params, searchParams }: PageProps<"/anime/[id]/cast">) {
  return (
    <ErrorBoundary title="Cast failed to load">
      <Suspense fallback={<MediaCastSkeleton />}>
        {Promise.all([params, searchParams]).then(([{ id }, sp]) => (
          <MediaCastSection id={parseEntityId(id)} mediaType="ANIME" page={parsePage(sp["page"])} />
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
