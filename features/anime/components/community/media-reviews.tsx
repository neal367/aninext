import { MessageSquareIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Crossfade } from "@/components/ui/crossfade";
import { MediaImage } from "@/components/ui/media-image";
import { SourceErrorPanel } from "@/components/ui/source-error";
import {
  getAnimePageBatch,
  getMangaPageBatch,
  getMediaReviews,
} from "@/features/anime/anime-queries";
import { getMediaCover, getMediaTitle } from "@/features/anime/lib/media-helpers";
import { safeRead } from "@/features/anime/lib/safe-read";
import { mediaHref, mediaReviewsHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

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

  const [batchResult, reviewsResult] = await Promise.all([
    safeRead(() => (mediaType === "MANGA" ? getMangaPageBatch(id) : getAnimePageBatch(id))),
    safeRead(() => getMediaReviews(id, sort, page)),
  ]);
  if ("error" in batchResult) return <SourceErrorPanel info={batchResult.error} />;
  if ("error" in reviewsResult) return <SourceErrorPanel info={reviewsResult.error} />;
  if (!batchResult.data.media) notFound();

  const media = batchResult.data.media;
  const { items, pageInfo } = reviewsResult.data;
  const title = getMediaTitle(media);
  const cover = getMediaCover(media, "medium");
  const totalPages = Math.max(1, Math.ceil(pageInfo.total / 24));
  const linkClass =
    "font-mono text-[0.75rem] uppercase tracking-[0.12em] underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring";

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <Link
        href={mediaHref(media)}
        transitionTypes={["nav-back"]}
        className="group flex items-center gap-4 focus-ring"
      >
        <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-[2px] bg-surface-2">
          {cover ? (
            <MediaImage
              src={cover}
              alt={`${title} cover`}
              fill
              sizes="56px"
              className="object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center p-1 text-center font-mono text-[0.625rem] uppercase text-muted-foreground">
              {title}
            </div>
          )}
        </div>
        <div className="min-w-0">
          <p className="font-mono text-[0.75rem] uppercase tracking-[0.16em] text-signal">
            {mediaType === "MANGA" ? "Manga reviews" : "Anime reviews"}
          </p>
          <h1 className="display mt-1 line-clamp-2 text-[clamp(1.8rem,4vw,3rem)]">{title}</h1>
        </div>
      </Link>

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
