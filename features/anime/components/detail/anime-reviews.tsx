import { MessageSquareIcon } from "lucide-react";

import { ReviewCard, ReviewsListSkeleton } from "../community/review-card";
import { EmptyState } from "../shared/empty-state";

import type { Review } from "@/features/anime/types/anime";

export function AnimeReviews({ reviews }: { reviews: Review[] }) {
  "use memo";
  if (reviews.length === 0) {
    return <EmptyState icon={MessageSquareIcon} title="No reviews" />;
  }

  return (
    <div className="divide-y divide-border-soft border-t border-border-soft">
      {reviews.map((review) => (
        <ReviewCard key={review.id} review={review} />
      ))}
    </div>
  );
}

export function AnimeReviewsSkeleton() {
  return <ReviewsListSkeleton count={3} />;
}
