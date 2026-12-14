import Link from "next/link";

import { MediaImage } from "@/components/ui/media-image";
import { getCover, getTitle, stripHtml } from "@/features/anime/lib/media-helpers";
import { formatReviewDate, helpfulPercent } from "@/features/anime/lib/review-format";
import { mediaHref, reviewHref, userHref } from "@/lib/routes";

import { MediaScore } from "../shared/media-score";

import type { Review } from "@/features/anime/types/anime";

/**
 * One review summary. The index shows the reviewed title; the detail page
 * already sits on that title, so it can omit the media header.
 */
export function ReviewCard({
  review,
  showMedia = false,
}: {
  review: Review;
  showMedia?: boolean | undefined;
}) {
  const summary = stripHtml(review.summary);
  const date = formatReviewDate(review.createdAt);
  const helpful = helpfulPercent(review);
  const score = review.score !== undefined && review.score > 0 ? review.score : undefined;
  const media = review.media;
  const mediaCover = media ? getCover(media.coverImage, "medium") : undefined;

  return (
    <article aria-label={`Review by ${review.user.name}`} className="py-5 first:pt-0 last:pb-0">
      {showMedia && media && (
        <Link href={mediaHref(media)} className="group mb-4 flex items-center gap-3 focus-ring">
          <div className="relative h-16 w-11 shrink-0 overflow-hidden rounded-[2px] bg-surface-2">
            {mediaCover ? (
              <MediaImage
                src={mediaCover}
                alt={getTitle(media.title)}
                fill
                sizes="44px"
                className="object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
              />
            ) : (
              <span className="flex h-full items-center justify-center p-1 text-center font-mono text-[0.625rem] uppercase text-muted-foreground">
                {getTitle(media.title)}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <p className="row-title">{getTitle(media.title)}</p>
            <p className="row-sub">{media.type === "MANGA" ? "Manga" : "Anime"}</p>
          </div>
        </Link>
      )}

      <div className="flex items-start gap-3.5">
        <div className="relative size-9 shrink-0 overflow-hidden rounded-full bg-surface-2">
          {review.user.avatar?.medium ? (
            <MediaImage
              src={review.user.avatar.medium}
              alt={review.user.name}
              fill
              sizes="36px"
              className="object-cover"
            />
          ) : (
            <span className="flex size-full items-center justify-center font-mono text-[0.8125rem] text-muted-foreground">
              {review.user.name.charAt(0)}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <Link
              href={userHref(review.user.name)}
              className="font-mono text-[0.8125rem] text-foreground underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring"
            >
              {review.user.name}
            </Link>
            {score !== undefined && (
              <span className="flex items-baseline gap-1 font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground">
                <MediaScore score={score} className="text-[0.8125rem]" />
                <span>/10</span>
              </span>
            )}
          </div>

          {summary && (
            <p className="mt-2 line-clamp-3 text-[0.9375rem] leading-7 text-muted-foreground">
              {summary}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-muted-foreground">
            {helpful !== undefined && <span>{helpful}% helpful</span>}
            {date && <span>{date}</span>}
            <Link
              href={reviewHref(review.id)}
              className="text-foreground/75 underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring"
            >
              Read review
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

export function ReviewsListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="flex gap-3 border-b border-border-soft pb-4">
          <div className="shimmer size-9 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="shimmer h-3 w-1/3 rounded-[2px]" />
            <div className="shimmer h-3 w-full rounded-[2px]" />
            <div className="shimmer h-3 w-4/5 rounded-[2px]" />
          </div>
        </div>
      ))}
    </div>
  );
}
