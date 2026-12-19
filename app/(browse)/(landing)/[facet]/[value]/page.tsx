import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { FacetLandingSection } from "@/features/anime/components/browse/facet-landing";
import { MediaLandingSkeleton } from "@/features/anime/components/browse/media-landing";
import { TagLandingHeader } from "@/features/anime/components/browse/tag-landing";
import { AnimeResults } from "@/features/anime/components/detail/anime-results";
import { MediaGridSkeleton } from "@/features/anime/components/shared/media-grid";
import { facetMetadata, parseFacet, parseTagLandingName } from "@/features/anime/lib/facets";
import { SITE_URL } from "@/lib/site";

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

          if (parsedFacet === "tag") {
            const name = parseTagLandingName(value);
            if (!name) notFound();
            return (
              <PageTransition>
                <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
                  <TagLandingHeader name={name} />
                  <div className="mt-8">
                    <ErrorBoundary title="Tag results failed to load">
                      <Suspense fallback={<MediaGridSkeleton count={25} />}>
                        <AnimeResults
                          collection="trending"
                          filters={{ tag: [name] }}
                          jsonLdName={`Tagged: ${name}`}
                          jsonLdUrl={`${SITE_URL}/tag/${encodeURIComponent(name)}`}
                        />
                      </Suspense>
                    </ErrorBoundary>
                  </div>
                </div>
              </PageTransition>
            );
          }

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
