import { Suspense } from "react";

import { ErrorBoundary } from "@/components/ui/error-boundary";
import { getMangaPageBatch } from "@/features/anime/anime-queries";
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
}: Pick<PageProps<"/manga/[id]/cast">, "params">): Promise<Metadata> {
  const { id } = await params;
  const mangaId = parseEntityId(id);
  if (mangaId === null) return {};

  try {
    const { media } = await getMangaPageBatch(mangaId);
    if (!media) return {};
    const title = getMediaTitle(media);
    return {
      title: `${title} cast`,
      description: `Characters of ${title}.`,
      alternates: { canonical: `/manga/${mangaId}/cast` },
    };
  } catch {
    return {};
  }
}

export default function MangaCastPage({ params, searchParams }: PageProps<"/manga/[id]/cast">) {
  return (
    <ErrorBoundary title="Cast failed to load">
      <Suspense fallback={<MediaCastSkeleton />}>
        {Promise.all([params, searchParams]).then(([{ id }, sp]) => (
          <MediaCastSection id={parseEntityId(id)} mediaType="MANGA" page={parsePage(sp["page"])} />
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
