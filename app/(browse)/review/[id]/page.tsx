import { Suspense } from "react";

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
  return reviewId === null ? {} : getReviewMetadata(reviewId);
}

export default function ReviewDetailPage({ params }: PageProps<"/review/[id]">) {
  return (
    <ErrorBoundary title="Review failed to load">
      <Suspense fallback={<ReviewPageSkeleton />}>
        {params.then(({ id }) => (
          <ReviewPageSection id={parseEntityId(id)} />
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
