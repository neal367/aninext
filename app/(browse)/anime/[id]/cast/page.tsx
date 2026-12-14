import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { mediaMetadata } from "@/features/anime/anime-metadata";
import { MediaCastSection, MediaCastSkeleton } from "@/features/anime/components/detail/media-cast";
import { parseEntityId } from "@/features/anime/lib/entity";
import { parsePageParam } from "@/lib/page-params";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/anime/[id]/cast">, "params">): Promise<Metadata> {
  const { id } = await params;
  const animeId = parseEntityId(id);
  return animeId === null
    ? {}
    : mediaMetadata(animeId, "ANIME", {
        label: "cast",
        path: "/cast",
        description: (title) => `Characters and voice actors of ${title}.`,
      });
}

export default function AnimeCastPage({ params, searchParams }: PageProps<"/anime/[id]/cast">) {
  return (
    <PageTransition>
      <ErrorBoundary title="Cast failed to load">
        <RevealSuspense fallback={<MediaCastSkeleton />}>
          {Promise.all([params, searchParams]).then(([{ id }, sp]) => (
            <MediaCastSection
              id={parseEntityId(id)}
              mediaType="ANIME"
              page={parsePageParam(sp["page"], 100)}
            />
          ))}
        </RevealSuspense>
      </ErrorBoundary>
    </PageTransition>
  );
}
