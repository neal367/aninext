import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  FormatLandingSection,
  MediaLandingSkeleton,
} from "@/features/anime/components/browse/media-landing";
import { parseFormatLanding } from "@/features/anime/lib/landings";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/format/[format]">, "params">): Promise<Metadata> {
  const { format } = await params;
  const def = parseFormatLanding(format);
  if (!def) return {};
  return {
    title: `${def.label} anime and manga`,
    description: `The highest-rated ${def.label.toLowerCase()} anime and manga on AniList.`,
    alternates: { canonical: `/format/${def.param}` },
  };
}

export default function FormatPage({ params }: PageProps<"/format/[format]">) {
  return (
    <ErrorBoundary title="Format failed to load">
      <Suspense fallback={<MediaLandingSkeleton />}>
        {params.then(({ format }) => (
          <PageTransition>
            <FormatLandingSection param={format} />
          </PageTransition>
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
