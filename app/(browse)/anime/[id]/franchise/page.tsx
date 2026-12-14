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
}: Pick<PageProps<"/anime/[id]/franchise">, "params">): Promise<Metadata> {
  const { id } = await params;
  const animeId = parseEntityId(id);
  if (animeId === null) return {};

  try {
    const { media } = await getFranchise(animeId);
    if (!media) return {};
    const title = getMediaTitle(media);
    return {
      title: `${title} watch order`,
      description: `Chronological franchise order for ${title}.`,
      alternates: { canonical: `/anime/${animeId}/franchise` },
    };
  } catch {
    return {};
  }
}

export default function FranchisePage({
  params,
  searchParams,
}: PageProps<"/anime/[id]/franchise">) {
  return (
    <ErrorBoundary title="Franchise failed to load">
      <Suspense fallback={<FranchiseSkeleton />}>
        {Promise.all([params, searchParams]).then(([{ id }, sp]) => (
          <FranchiseSection id={parseEntityId(id)} includeAll={sp["all"] === "1"} />
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
