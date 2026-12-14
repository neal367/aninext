import { Suspense } from "react";

import { ErrorBoundary } from "@/components/ui/error-boundary";
import { getMediaEpisodes } from "@/features/anime/anime-queries";
import {
  MediaEpisodesSection,
  MediaEpisodesSkeleton,
} from "@/features/anime/components/detail/media-episodes";
import { parseEntityId } from "@/features/anime/lib/entity";
import { getTitle } from "@/features/anime/lib/media-helpers";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/anime/[id]/episodes">, "params">): Promise<Metadata> {
  const { id } = await params;
  const animeId = parseEntityId(id);
  if (animeId === null) return {};

  try {
    const media = await getMediaEpisodes(animeId);
    if (!media) return {};
    const title = getTitle(media.title);
    return {
      title: `${title} episodes`,
      description: `Streaming episodes and upcoming airings of ${title}.`,
      alternates: { canonical: `/anime/${animeId}/episodes` },
    };
  } catch {
    return {};
  }
}

export default function AnimeEpisodesPage({ params }: PageProps<"/anime/[id]/episodes">) {
  return (
    <ErrorBoundary title="Episodes failed to load">
      <Suspense fallback={<MediaEpisodesSkeleton />}>
        {params.then(({ id }) => (
          <MediaEpisodesSection id={parseEntityId(id)} />
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
