import { notFound } from "next/navigation";

import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { getReviewMetadata } from "@/features/anime/anime-metadata";
import {
  ReviewPageSection,
  ReviewPageSkeleton,
} from "@/features/anime/components/community/review-page";
import { parseEntityId } from "@/features/anime/lib/entity";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/review/[id]">, "params">): Promise<Metadata> {
  const { id } = await params;
  const reviewId = parseEntityId(id);
  if (reviewId === null) notFound();
  return getReviewMetadata(reviewId);
}

export default function ReviewDetailPage({ params }: PageProps<"/review/[id]">) {
  return (
    <PageTransition>
      <ErrorBoundary title="Review failed to load">
        <RevealSuspense fallback={<ReviewPageSkeleton />}>
          {params.then(({ id }) => (
            <ReviewPageSection id={parseEntityId(id)} />
          ))}
        </RevealSuspense>
      </ErrorBoundary>
    </PageTransition>
  );
}
