import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  DecadeLandingSection,
  MediaLandingSkeleton,
} from "@/features/anime/components/browse/media-landing";
import { parseDecadeLanding } from "@/features/anime/lib/landings";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/decade/[decade]">, "params">): Promise<Metadata> {
  const { decade } = await params;
  const parsed = parseDecadeLanding(decade);
  if (parsed === null) return {};
  return {
    title: `${parsed}s anime and manga`,
    description: `The highest-rated anime and manga that started in the ${parsed}s.`,
    alternates: { canonical: `/decade/${parsed}` },
  };
}

export default function DecadePage({ params }: PageProps<"/decade/[decade]">) {
  return (
    <ErrorBoundary title="Decade failed to load">
      <Suspense fallback={<MediaLandingSkeleton />}>
        {params.then(({ decade }) => (
          <PageTransition>
            <DecadeLandingSection param={decade} />
          </PageTransition>
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
