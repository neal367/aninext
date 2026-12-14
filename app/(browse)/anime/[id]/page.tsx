import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { mediaMetadata } from "@/features/anime/anime-metadata";
import {
  AnimeDetailBot,
  AnimeDetailSkeleton,
} from "@/features/anime/components/detail/anime-detail";
import { AnimeHeroSection, AnimeHeroSkeleton } from "@/features/anime/components/detail/anime-hero";

import type { Metadata } from "next";

function parseAnimeId(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;

  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0 || id > 2_147_483_647) return null;
  return id;
}

export async function generateMetadata({
  params,
}: Pick<PageProps<"/anime/[id]">, "params">): Promise<Metadata> {
  const { id } = await params;
  const animeId = parseAnimeId(id);
  return animeId === null ? {} : mediaMetadata(animeId, "ANIME");
}

export default function AnimeDetailPage({ params }: PageProps<"/anime/[id]">) {
  return (
    <PageTransition>
      <ErrorBoundary title="Anime details failed to load">
        <RevealSuspense fallback={<AnimeHeroSkeleton />}>
          {params.then(({ id }) => (
            <AnimeHeroSection id={parseAnimeId(id)} />
          ))}
        </RevealSuspense>
      </ErrorBoundary>
      <ErrorBoundary title="Anime sections failed to load">
        <RevealSuspense fallback={<AnimeDetailSkeleton />}>
          {params.then(({ id }) => (
            <AnimeDetailBot id={parseAnimeId(id)} />
          ))}
        </RevealSuspense>
      </ErrorBoundary>
    </PageTransition>
  );
}
