import { notFound } from "next/navigation";

import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { getStudioMetadata } from "@/features/anime/anime-metadata";
import {
  StudioProfileSection,
  StudioProfileSkeleton,
} from "@/features/anime/components/people/studio-profile";
import { parseEntityId } from "@/features/anime/lib/entity";
import { parseStudioParams } from "@/features/anime/lib/studio";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/studio/[id]/[slug]">, "params">): Promise<Metadata> {
  const { id } = await params;
  const studioId = parseEntityId(id);
  if (studioId === null) notFound();
  return getStudioMetadata(studioId);
}

export default function StudioSlugPage({ params, searchParams }: PageProps<"/studio/[id]/[slug]">) {
  return (
    <PageTransition>
      <ErrorBoundary title="Studio profile failed to load">
        <RevealSuspense fallback={<StudioProfileSkeleton />}>
          {Promise.all([params, searchParams]).then(([{ id }, sp]) => (
            <StudioProfileSection id={parseEntityId(id)} params={parseStudioParams(sp)} />
          ))}
        </RevealSuspense>
      </ErrorBoundary>
    </PageTransition>
  );
}
