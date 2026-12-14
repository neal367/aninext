import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { GenreLandingSection } from "@/features/anime/components/browse/genre-landing";
import { MediaLandingSkeleton } from "@/features/anime/components/browse/media-landing";
import { isGenre } from "@/features/anime/lib/genres";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/genre/[genre]">, "params">): Promise<Metadata> {
  const { genre } = await params;
  if (!isGenre(genre)) return {};

  return {
    title: `${genre} anime and manga`,
    description: `The highest-rated ${genre.toLowerCase()} anime and manga on AniList.`,
    alternates: { canonical: `/genre/${encodeURIComponent(genre)}` },
  };
}

export default function GenrePage({ params }: PageProps<"/genre/[genre]">) {
  return (
    <ErrorBoundary title="Genre failed to load">
      <Suspense fallback={<MediaLandingSkeleton />}>
        {params.then(({ genre }) => (
          <PageTransition>
            <GenreLandingSection genre={genre} />
          </PageTransition>
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
