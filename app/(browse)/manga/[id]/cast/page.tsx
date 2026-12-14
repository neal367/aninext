import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { mediaMetadata } from "@/features/anime/anime-metadata";
import { MediaCastSection, MediaCastSkeleton } from "@/features/anime/components/detail/media-cast";
import { parseEntityId } from "@/features/anime/lib/entity";
import { parsePageParam } from "@/lib/page-params";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/manga/[id]/cast">, "params">): Promise<Metadata> {
  const { id } = await params;
  const mangaId = parseEntityId(id);
  return mangaId === null
    ? {}
    : mediaMetadata(mangaId, "MANGA", {
        label: "cast",
        path: "/cast",
        description: (title) => `Characters of ${title}.`,
      });
}

export default function MangaCastPage({ params, searchParams }: PageProps<"/manga/[id]/cast">) {
  return (
    <PageTransition>
      <ErrorBoundary title="Cast failed to load">
        <RevealSuspense fallback={<MediaCastSkeleton />}>
          {Promise.all([params, searchParams]).then(([{ id }, sp]) => (
            <MediaCastSection
              id={parseEntityId(id)}
              mediaType="MANGA"
              page={parsePageParam(sp["page"], 100)}
            />
          ))}
        </RevealSuspense>
      </ErrorBoundary>
    </PageTransition>
  );
}
