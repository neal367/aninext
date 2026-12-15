import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { CommunityNav } from "@/features/anime/components/community/community-nav";
import {
  ReviewsIndex,
  ReviewsIndexSkeleton,
} from "@/features/anime/components/community/reviews-index";
import { parsePageParam } from "@/lib/page-params";

import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Reviews",
    description: "Top-rated anime and manga reviews from the AniList community.",
    alternates: { canonical: "/reviews" },
    robots: { index: false, follow: true },
  };
}

export default function ReviewsPage({ searchParams }: PageProps<"/reviews">) {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <PageTransition>
        <header>
          <h1 className="display text-[clamp(2.4rem,6vw,4rem)]">Reviews</h1>
          <p className="mt-3 max-w-xl text-[0.95rem] leading-7 text-muted-foreground">
            Top-rated anime and manga reviews from the AniList community.
          </p>
          <div className="mt-5 sm:mt-6">
            <CommunityNav active="reviews" />
          </div>
        </header>

        <ErrorBoundary title="Reviews failed to load">
          <RevealSuspense fallback={<ReviewsIndexSkeleton />}>
            {searchParams.then((sp) => (
              <ReviewsIndex page={parsePageParam(sp["page"], 100)} />
            ))}
          </RevealSuspense>
        </ErrorBoundary>
      </PageTransition>
    </div>
  );
}
