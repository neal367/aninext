import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  PopularPeopleSection,
  PopularPeopleSkeleton,
} from "@/features/anime/components/people/popular-people";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Most loved staff",
  description: "The writers, directors, and artists AniList readers favourite most.",
  alternates: { canonical: "/staff/top" },
};

export default function TopStaffPage({ searchParams }: PageProps<"/staff/top">) {
  return (
    <ErrorBoundary title="Staff failed to load">
      <Suspense fallback={<PopularPeopleSkeleton />}>
        {searchParams.then((sp) => (
          <PageTransition>
            <PopularPeopleSection kind="staff" page={sp["page"]} />
          </PageTransition>
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
