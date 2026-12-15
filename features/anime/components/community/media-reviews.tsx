import { MessageSquareIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Crossfade } from "@/components/ui/crossfade";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getMediaReviews } from "@/features/anime/anime-queries";
import { safeRead } from "@/features/anime/lib/safe-read";
import { mediaReviewsHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { MediaSubpageHeader } from "../detail/media-subpage-header";
import { EmptyState } from "../shared/empty-state";
import { ReviewCard, ReviewsListSkeleton } from "./review-card";

import type { MediaReviewSort, MediaType } from "@/features/anime/types/anime";

const SORT_OPTIONS: { value: MediaReviewSort; label: string }[] = [
  { value: "rating", label: "Top rated" },
  { value: "newest", label: "Newest" },
  { value: "score", label: "Highest score" },
];

export async function MediaReviewsSection({
  id,
  mediaType,
  page,
  sort,
}: {
  id: number | null;
  mediaType: MediaType;
  page: number;
  sort: MediaReviewSort;
}) {
  if (id === null) notFound();

  const result = await safeRead(() => getMediaReviews(id, mediaType, sort, page));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  const { media, items, pageInfo } = result.data;
  if (!media) notFound();
  const totalPages = Math.max(1, Math.ceil(pageInfo.total / 24));
  const linkClass =
    "font-mono text-[0.75rem] uppercase tracking-[0.12em] underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring";

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <MediaSubpageHeader
        media={media}
        label={mediaType === "MANGA" ? "Manga reviews" : "Anime reviews"}
      />

      <nav
        aria-label="Review sort"
        className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-border-soft pt-5"
      >
        {SORT_OPTIONS.map((option) => (
          <Link
            key={option.value}
            href={mediaReviewsHref(media, { sort: option.value })}
            aria-current={sort === option.value ? "page" : undefined}
            className={cn(
              linkClass,
              sort === option.value ? "text-signal" : "text-muted-foreground",
            )}
          >
            {option.label}
          </Link>
        ))}
      </nav>

      <Crossfade key={`${sort}-${page}`} name="media-reviews">
        {items.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              icon={MessageSquareIcon}
              title="No reviews yet"
              description="No community reviews for this title."
            />
          </div>
        ) : (
          <div className="mt-6 space-y-1">
            {items.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </div>
        )}

        {!(page <= 1 && !pageInfo.hasNextPage) && (
          <nav
            aria-label="Review pages"
            className="mt-8 flex items-center justify-between border-t border-border-soft pt-4 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
          >
            {page > 1 ? (
              <Link
                href={mediaReviewsHref(media, { page: page - 1, sort })}
                transitionTypes={["nav-back"]}
                className={linkClass}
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
                href={mediaReviewsHref(media, { page: page + 1, sort })}
                transitionTypes={["nav-forward"]}
                className={linkClass}
              >
                Next
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </Crossfade>
    </div>
  );
}

export function MediaReviewsSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="space-y-4">
        <div className="shimmer h-4 w-32 rounded-[2px]" />
        <div className="shimmer h-12 w-2/3 rounded-[2px]" />
      </div>
      <div className="mt-10">
        <ReviewsListSkeleton count={6} />
      </div>
    </div>
  );
}
