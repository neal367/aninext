import { MessageSquareIcon } from "lucide-react";
import Link from "next/link";

import { Crossfade } from "@/components/ui/crossfade";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getReviewsIndex } from "@/features/anime/anime-queries";
import { safeRead } from "@/features/anime/lib/safe-read";
import { reviewsHref } from "@/lib/routes";

import { EmptyState } from "../shared/empty-state";
import { ReviewCard } from "./review-card";

export async function ReviewsIndex({ page }: { page: number }) {
  const result = await safeRead(() => getReviewsIndex(page));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;

  const { items, pageInfo } = result.data;
  if (items.length === 0) {
    return (
      <div className="mt-8">
        <EmptyState icon={MessageSquareIcon} title="No reviews" />
      </div>
    );
  }

  const totalPages = Math.max(1, Math.ceil(pageInfo.total / 24));

  return (
    <>
      <Crossfade key={page} name="reviews-list">
        <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {items.map((review) => (
            <ReviewCard key={review.id} review={review} showMedia />
          ))}
        </div>
      </Crossfade>

      {!(page <= 1 && !pageInfo.hasNextPage) && (
        <nav
          aria-label="Review pages"
          className="mt-8 flex items-center justify-between rounded-[2px] border border-border-soft/60 bg-surface-1/20 px-4 py-3 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
        >
          {page > 1 ? (
            <Link
              href={reviewsHref(page - 1)}
              transitionTypes={["nav-back"]}
              className="inline-flex min-h-9 items-center rounded-[2px] underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
            >
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span>
            Page {page} of {totalPages}
          </span>
          {pageInfo.hasNextPage ? (
            <Link
              href={reviewsHref(page + 1)}
              transitionTypes={["nav-forward"]}
              className="inline-flex min-h-9 items-center rounded-[2px] underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
            >
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}

export function ReviewsIndexSkeleton() {
  return (
    <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-2">
      {Array.from({ length: 12 }).map((_, index) => (
        <div
          key={index}
          className="flex gap-4 rounded-[3px] border border-border-soft/60 bg-surface-1/20 p-5"
        >
          <div className="shimmer h-24 w-16 shrink-0 rounded-[2px]" />
          <div className="flex-1 space-y-3">
            <div className="shimmer h-4 w-1/3 rounded-[2px]" />
            <div className="shimmer h-3 w-full rounded-[2px]" />
            <div className="shimmer h-3 w-4/5 rounded-[2px]" />
          </div>
        </div>
      ))}
    </div>
  );
}
