import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  MediaLandingSkeleton,
  SourceLandingSection,
} from "@/features/anime/components/browse/media-landing";
import { parseSourceLanding } from "@/features/anime/lib/landings";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/source/[source]">, "params">): Promise<Metadata> {
  const { source } = await params;
  const def = parseSourceLanding(source);
  if (!def) return {};
  return {
    title: `${def.label} anime and manga`,
    description: `The highest-rated anime and manga originally from ${def.label.toLowerCase()} sources.`,
    alternates: { canonical: `/source/${def.param}` },
  };
}

export default function SourcePage({ params }: PageProps<"/source/[source]">) {
  return (
    <ErrorBoundary title="Source failed to load">
      <Suspense fallback={<MediaLandingSkeleton />}>
        {params.then(({ source }) => (
          <PageTransition>
            <SourceLandingSection param={source} />
          </PageTransition>
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
