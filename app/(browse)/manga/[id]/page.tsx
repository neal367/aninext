import { notFound } from "next/navigation";
import { Suspense } from "react";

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
  if (mangaId === null) notFound();
  return mediaMetadata(mangaId, "MANGA");
}

export default function MangaDetailPage({ params }: PageProps<"/manga/[id]">) {
  return (
    <>
      <ErrorBoundary title="Manga details failed to load">
        <Suspense fallback={<MangaHeroSkeleton />}>
          {params.then(({ id }) => (
            <MangaHeroSection id={parseEntityId(id)} />
          ))}
        </Suspense>
      </ErrorBoundary>
      <ErrorBoundary title="Manga sections failed to load">
        <Suspense fallback={<MangaDetailSkeleton />}>
          {params.then(({ id }) => (
            <MangaDetailBot id={parseEntityId(id)} />
          ))}
        </Suspense>
      </ErrorBoundary>
    </>
  );
}
