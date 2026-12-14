import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  PopularStudiosSection,
  PopularStudiosSkeleton,
} from "@/features/anime/components/people/popular-studios";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Most loved studios",
  description: "The studios AniList readers have favourited the most.",
  alternates: { canonical: "/studio/top" },
};

export default function TopStudiosPage({ searchParams }: PageProps<"/studio/top">) {
  return (
    <PageTransition>
      <ErrorBoundary title="Studios failed to load">
        <RevealSuspense fallback={<PopularStudiosSkeleton />}>
          {searchParams.then((sp) => (
            <PopularStudiosSection page={sp["page"]} />
          ))}
        </RevealSuspense>
      </ErrorBoundary>
    </PageTransition>
  );
}
