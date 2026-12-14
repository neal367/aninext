import { Suspense } from "react";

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
}: Pick<PageProps<"/anime/[id]/franchise">, "params">): Promise<Metadata> {
  const { id } = await params;
  const animeId = parseEntityId(id);
  return animeId === null
    ? {}
    : mediaMetadata(animeId, "ANIME", {
        label: "watch order",
        path: "/franchise",
        description: (title) => `Chronological franchise order for ${title}.`,
      });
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
