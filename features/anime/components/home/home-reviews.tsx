import { ScrollRail } from "@/components/ui/scroll-rail";
import { ViewAllLink } from "@/components/ui/view-all-link";

import { ReviewCard } from "../community/review-card";
import { SectionHeader } from "../shared/section-header";

import type { Review } from "@/features/anime/types/anime";

/** 07 — the community's highest-rated recent reviews, browsable sideways. */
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
      <ScrollRail label="Community reviews" bleed autoLoop>
        {reviews.slice(0, 6).map((review) => (
          <div
            key={review.id}
            className="w-[86vw] max-w-[460px] shrink-0 snap-start sm:w-[58vw] lg:w-[420px] [&>article]:h-full"
          >
            <ReviewCard review={review} showMedia />
          </div>
        ))}
      </ScrollRail>
    </section>
  );
}
