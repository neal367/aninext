import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { mediaMetadata } from "@/features/anime/anime-metadata";
import {
  FranchiseSection,
  FranchiseSkeleton,
} from "@/features/anime/components/detail/franchise-timeline";
import { parseEntityId } from "@/features/anime/lib/entity";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/manga/[id]/franchise">, "params">): Promise<Metadata> {
  const { id } = await params;
  const mangaId = parseEntityId(id);
  return mangaId === null
    ? {}
    : mediaMetadata(mangaId, "MANGA", {
        label: "read order",
        path: "/franchise",
        description: (title) => `Chronological franchise order for ${title}.`,
      });
}

export default function MangaFranchisePage({
  params,
  searchParams,
}: PageProps<"/manga/[id]/franchise">) {
  return (
    <PageTransition>
      <ErrorBoundary title="Manga franchise failed to load">
        <RevealSuspense fallback={<FranchiseSkeleton />}>
          {Promise.all([params, searchParams]).then(([{ id }, sp]) => (
            <FranchiseSection
              id={parseEntityId(id)}
              mediaType="MANGA"
              includeAll={sp["all"] === "1"}
            />
          ))}
        </RevealSuspense>
      </ErrorBoundary>
    </PageTransition>
  );
}
