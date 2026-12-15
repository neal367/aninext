import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { FacetLandingSection } from "@/features/anime/components/browse/facet-landing";
import { MediaLandingSkeleton } from "@/features/anime/components/browse/media-landing";
import { facetMetadata, parseFacet } from "@/features/anime/lib/facets";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/[facet]/[value]">, "params">): Promise<Metadata> {
  const { facet, value } = await params;
  const parsedFacet = parseFacet(facet);
  if (!parsedFacet) return {};
  return facetMetadata(parsedFacet, value) ?? {};
}

export default function FacetPage({ params }: PageProps<"/[facet]/[value]">) {
  return (
    <ErrorBoundary title="Browse page failed to load">
      <Suspense fallback={<MediaLandingSkeleton />}>
        {params.then(({ facet, value }) => {
          const parsedFacet = parseFacet(facet);
          if (!parsedFacet) notFound();
          return (
            <PageTransition>
              <FacetLandingSection facet={parsedFacet} param={value} />
            </PageTransition>
          );
        })}
      </Suspense>
    </ErrorBoundary>
  );
}
