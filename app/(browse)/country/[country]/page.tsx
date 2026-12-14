import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  CountryLandingSection,
  MediaLandingSkeleton,
} from "@/features/anime/components/browse/media-landing";
import { parseCountryLanding } from "@/features/anime/lib/landings";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/country/[country]">, "params">): Promise<Metadata> {
  const { country } = await params;
  const def = parseCountryLanding(country);
  if (!def) return {};
  return {
    title: `${def.label} anime and manga`,
    description: `The highest-rated anime and manga from ${def.label}.`,
    alternates: { canonical: `/country/${def.param}` },
  };
}

export default function CountryPage({ params }: PageProps<"/country/[country]">) {
  return (
    <ErrorBoundary title="Country failed to load">
      <Suspense fallback={<MediaLandingSkeleton />}>
        {params.then(({ country }) => (
          <PageTransition>
            <CountryLandingSection param={country} />
          </PageTransition>
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
