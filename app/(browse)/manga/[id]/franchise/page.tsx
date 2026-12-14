import { Suspense } from "react";

import { ErrorBoundary } from "@/components/ui/error-boundary";
import { getFranchise } from "@/features/anime/anime-queries";
import {
  FranchiseSection,
  FranchiseSkeleton,
} from "@/features/anime/components/detail/franchise-timeline";
import { parseEntityId } from "@/features/anime/lib/entity";
import { getMediaTitle } from "@/features/anime/lib/media-helpers";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/manga/[id]/franchise">, "params">): Promise<Metadata> {
  const { id } = await params;
  const mangaId = parseEntityId(id);
  if (mangaId === null) return {};

  try {
    const { media } = await getFranchise(mangaId, "MANGA");
    if (!media) return {};
    const title = getMediaTitle(media);
    return {
      title: `${title} read order`,
      description: `Chronological franchise order for ${title}.`,
      alternates: { canonical: `/manga/${mangaId}/franchise` },
    };
  } catch {
    return {};
  }
}

export default function MangaFranchisePage({
  params,
  searchParams,
}: PageProps<"/manga/[id]/franchise">) {
  return (
    <ErrorBoundary title="Manga franchise failed to load">
      <Suspense fallback={<FranchiseSkeleton />}>
        {Promise.all([params, searchParams]).then(([{ id }, sp]) => (
          <FranchiseSection
            id={parseEntityId(id)}
            mediaType="MANGA"
            includeAll={sp["all"] === "1"}
          />
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
