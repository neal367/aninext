import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { mediaMetadata } from "@/features/anime/anime-metadata";
import {
  MangaDetailBot,
  MangaDetailSkeleton,
} from "@/features/anime/components/detail/manga-detail";
import { MangaHeroSection, MangaHeroSkeleton } from "@/features/anime/components/detail/manga-hero";
import { parseEntityId } from "@/features/anime/lib/entity";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/manga/[id]">, "params">): Promise<Metadata> {
  const { id } = await params;
  const mangaId = parseEntityId(id);
  return mangaId === null ? {} : mediaMetadata(mangaId, "MANGA");
}

export default function MangaDetailPage({ params }: PageProps<"/manga/[id]">) {
  return (
    <PageTransition>
      <ErrorBoundary title="Manga details failed to load">
        <RevealSuspense fallback={<MangaHeroSkeleton />}>
          {params.then(({ id }) => (
            <MangaHeroSection id={parseEntityId(id)} />
          ))}
        </RevealSuspense>
      </ErrorBoundary>
      <ErrorBoundary title="Manga sections failed to load">
        <RevealSuspense fallback={<MangaDetailSkeleton />}>
          {params.then(({ id }) => (
            <MangaDetailBot id={parseEntityId(id)} />
          ))}
        </RevealSuspense>
      </ErrorBoundary>
    </PageTransition>
  );
}
