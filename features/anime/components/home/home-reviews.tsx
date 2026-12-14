import { ViewAllLink } from "@/components/ui/view-all-link";

import { ReviewCard } from "../community/review-card";
import { SectionHeader } from "../shared/section-header";

import type { Review } from "@/features/anime/types/anime";

/** 07 — the community's highest-rated recent reviews. */
export function HomeReviews({ reviews }: { reviews: Review[] }) {
  "use memo";
  if (reviews.length === 0) return null;

  return (
    <section aria-labelledby="home-reviews">
      <SectionHeader
        id="home-reviews"
        index="07"
        title="From the community"
        action={<ViewAllLink href="/reviews">All reviews</ViewAllLink>}
      />
      <div className="grid grid-cols-1 gap-x-12 lg:grid-cols-2">
        {reviews.slice(0, 4).map((review) => (
          <ReviewCard key={review.id} review={review} showMedia />
        ))}
      </div>
    </section>
  );
}
