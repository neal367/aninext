import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  PopularPeopleSection,
  PopularPeopleSkeleton,
} from "@/features/anime/components/people/popular-people";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Most loved characters",
  description: "The characters AniList readers have favourited the most.",
  alternates: { canonical: "/character/top" },
};

export default function TopCharactersPage({ searchParams }: PageProps<"/character/top">) {
  return (
    <PageTransition>
      <ErrorBoundary title="Characters failed to load">
        <RevealSuspense fallback={<PopularPeopleSkeleton />}>
          {searchParams.then((sp) => (
            <PopularPeopleSection kind="characters" page={sp["page"]} />
          ))}
        </RevealSuspense>
      </ErrorBoundary>
    </PageTransition>
  );
}
