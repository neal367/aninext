import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  MediaLandingSkeleton,
  YearLandingSection,
} from "@/features/anime/components/browse/media-landing";
import { parseYearLanding } from "@/features/anime/lib/landings";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/year/[year]">, "params">): Promise<Metadata> {
  const { year } = await params;
  const parsed = parseYearLanding(year);
  if (parsed === null) return {};
  return {
    title: `${parsed} anime and manga`,
    description: `The highest-rated anime and manga that started in ${parsed}.`,
    alternates: { canonical: `/year/${parsed}` },
  };
}

export default function YearPage({ params }: PageProps<"/year/[year]">) {
  return (
    <ErrorBoundary title="Year failed to load">
      <Suspense fallback={<MediaLandingSkeleton />}>
        {params.then(({ year }) => (
          <PageTransition>
            <YearLandingSection param={year} />
          </PageTransition>
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
