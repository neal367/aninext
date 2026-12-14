import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { mediaMetadata } from "@/features/anime/anime-metadata";
import {
  MediaEpisodesSection,
  MediaEpisodesSkeleton,
} from "@/features/anime/components/detail/media-episodes";
import { parseEntityId } from "@/features/anime/lib/entity";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/anime/[id]/episodes">, "params">): Promise<Metadata> {
  const { id } = await params;
  const animeId = parseEntityId(id);
  return animeId === null
    ? {}
    : mediaMetadata(animeId, "ANIME", {
        label: "episodes",
        path: "/episodes",
        description: (title) => `Streaming episodes and upcoming airings of ${title}.`,
      });
}

export default function AnimeEpisodesPage({ params }: PageProps<"/anime/[id]/episodes">) {
  return (
    <PageTransition>
      <ErrorBoundary title="Episodes failed to load">
        <RevealSuspense fallback={<MediaEpisodesSkeleton />}>
          {params.then(({ id }) => (
            <MediaEpisodesSection id={parseEntityId(id)} />
          ))}
        </RevealSuspense>
      </ErrorBoundary>
    </PageTransition>
  );
}
