import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  RecommendationsSection,
  RecommendationsSkeleton,
} from "@/features/anime/components/community/recommendations-explorer";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Community recommendations",
  description: "The pairs AniList readers recommend most.",
  alternates: { canonical: "/recommendations" },
  robots: { index: false, follow: true },
};

function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d+$/.test(raw)) return 1;
  return Math.min(100, Math.max(1, Number(raw)));
}

function parseMediaId(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export default function RecommendationsPage({ searchParams }: PageProps<"/recommendations">) {
  return (
    <ErrorBoundary title="Recommendations failed to load">
      <Suspense fallback={<RecommendationsSkeleton />}>
        {searchParams.then((sp) => (
          <PageTransition>
            <RecommendationsSection
              mediaId={parseMediaId(sp["media"])}
              page={parsePage(sp["page"])}
            />
          </PageTransition>
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
