import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  RecommendationsSection,
  RecommendationsSkeleton,
} from "@/features/anime/components/community/recommendations-explorer";
import { parsePageParam, parsePositiveIntParam } from "@/lib/page-params";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Community recommendations",
  description: "The pairs AniList readers recommend most.",
  alternates: { canonical: "/recommendations" },
  robots: { index: false, follow: true },
};

export default function RecommendationsPage({ searchParams }: PageProps<"/recommendations">) {
  return (
    <ErrorBoundary title="Recommendations failed to load">
      <Suspense fallback={<RecommendationsSkeleton />}>
        {searchParams.then((sp) => (
          <PageTransition>
            <RecommendationsSection
              mediaId={parsePositiveIntParam(sp["media"])}
              page={parsePageParam(sp["page"], 100)}
            />
          </PageTransition>
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
