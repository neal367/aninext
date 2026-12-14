import { Suspense } from "react";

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
    <div className="mx-auto w-full max-w-[1000px] px-4 pb-16 pt-10 sm:px-7 lg:px-10">
      <header>
        <p className="font-mono text-[0.8125rem] uppercase tracking-[0.16em] text-signal">
          Reviews
        </p>
        <h1 className="display mt-2 text-[clamp(2.8rem,7vw,5.4rem)]">What people are saying</h1>
        <p className="mt-4 max-w-xl text-[0.95rem] leading-7 text-muted-foreground">
          Top-rated anime and manga reviews from the AniList community.
        </p>
      </header>

      <Suspense fallback={<ReviewsIndexSkeleton />}>
        {searchParams.then((sp) => (
          <ReviewsIndex page={parsePageParam(sp["page"], 100)} />
        ))}
      </Suspense>
    </div>
  );
}
