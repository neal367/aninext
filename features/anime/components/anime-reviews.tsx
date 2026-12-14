import { MessageSquareIcon } from "lucide-react";

import { EmptyState } from "./empty-state";
import { ReviewCard, ReviewsListSkeleton } from "./review-card";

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
