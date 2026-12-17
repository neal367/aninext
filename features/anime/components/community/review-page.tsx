import Link from "next/link";
import { notFound } from "next/navigation";

import { JsonLd } from "@/components/ui/json-ld";
import { MediaImage } from "@/components/ui/media-image";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getReview } from "@/features/anime/anime-queries";
import { reviewJsonLd } from "@/features/anime/lib/json-ld";
import {
  getCover,
  getTitle,
  isSafeExternalUrl,
  stripHtml,
} from "@/features/anime/lib/media-helpers";
import {
  formatReviewDate,
  helpfulPercent,
  cleanReviewMarkdown,
} from "@/features/anime/lib/review-format";
import { safeRead } from "@/features/anime/lib/safe-read";
import { mediaHref, userHref } from "@/lib/routes";

import { MediaScore } from "../shared/media-score";
import { ReviewBody } from "./review-body";

import type { Review } from "@/features/anime/types/anime";

export async function ReviewPageSection({ id }: { id: number | null }) {
  if (id === null) notFound();

  const result = await safeRead(() => getReview(id));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  if (!result.data) notFound();

  return <ReviewPage review={result.data} />;
}

function ReviewPage({ review }: { review: Review }) {
  const media = review.media;
  const title = media ? getTitle(media.title) : "AniList review";
  const cover = media ? getCover(media.coverImage, "medium") : undefined;
  const date = formatReviewDate(review.createdAt);
  const helpful = helpfulPercent(review);
  const summary = stripHtml(review.summary);
  const body = review.body ? cleanReviewMarkdown(review.body) : summary;
  const siteUrl = isSafeExternalUrl(review.siteUrl) ? review.siteUrl : undefined;
  const score = review.score !== undefined && review.score > 0 ? review.score : undefined;

  return (
    <div className="mx-auto w-full max-w-[860px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <JsonLd data={reviewJsonLd(review)} />

      <Link
        href="/reviews"
        transitionTypes={["nav-back"]}
        className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
      >
        ← All reviews
      </Link>

      <header className="relative mt-5 overflow-hidden rounded-[3px] border border-border-soft/70 bg-surface-1/20 p-5 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,var(--signal-soft),transparent_58%)]"
        />
        {media ? (
          <Link href={mediaHref(media)} className="group relative flex items-center gap-4 sm:gap-5">
            <div className="relative h-28 w-[76px] shrink-0 overflow-hidden rounded-[2px] bg-surface-2 shadow-[0_18px_36px_-16px_rgba(0,0,0,0.85)] ring-1 ring-white/10 sm:h-32 sm:w-[86px]">
              {cover ? (
                <MediaImage
                  src={cover}
                  alt={title}
                  fill
                  sizes="86px"
                  className="object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
                />
              ) : (
                <span className="flex h-full items-center justify-center p-1 text-center font-mono text-[0.6875rem] uppercase text-muted-foreground">
                  {title}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[0.75rem] uppercase tracking-[0.16em] text-signal">
                {media.type === "MANGA" ? "Manga review" : "Anime review"}
              </p>
              <h1 className="display display-clamp mt-1.5 line-clamp-2 text-3xl sm:text-4xl">
                {title}
              </h1>
            </div>
          </Link>
        ) : (
          <h1 className="display relative text-3xl sm:text-4xl">Review</h1>
        )}

        <div className="relative mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border-soft/60 pt-4 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-muted-foreground">
          <span className="flex items-center gap-2.5">
            <span className="relative size-7 shrink-0 overflow-hidden rounded-full bg-surface-2 ring-1 ring-border-soft">
              {review.user.avatar?.medium ? (
                <MediaImage
                  src={review.user.avatar.medium}
                  alt={review.user.name}
                  fill
                  sizes="28px"
                  className="object-cover"
                />
              ) : (
                <span className="flex size-full items-center justify-center font-mono text-[0.6875rem]">
                  {review.user.name.charAt(0)}
                </span>
              )}
            </span>
            <Link
              href={userHref(review.user.name)}
              className="text-foreground/80 underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring"
            >
              {review.user.name}
            </Link>
          </span>
          {score !== undefined && (
            <span className="flex items-baseline gap-1 rounded-[2px] bg-signal/10 px-2 py-0.5 text-signal">
              <MediaScore score={score} className="text-[0.8125rem]" />
              <span>/10</span>
            </span>
          )}
          {helpful !== undefined && <span>{helpful}% helpful</span>}
          {date && <span>{date}</span>}
        </div>
      </header>

      {summary && (
        <p className="mt-6 border-l-2 border-signal/60 pl-4 text-lg leading-8 text-foreground/85 text-pretty">
          {summary}
        </p>
      )}

      {body ? (
        <article className="mt-6 rounded-[3px] border border-border-soft/60 bg-surface-1/15 p-5 sm:p-8 [&>div]:mt-0">
          <ReviewBody body={body} />
        </article>
      ) : (
        <p className="mt-6 text-[0.95rem] leading-7 text-pretty text-muted-foreground">
          This review has no body text.
        </p>
      )}

      <footer className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[2px] border border-border-soft/60 bg-surface-1/20 px-4 py-3 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground">
        {media && (
          <Link
            href={mediaHref(media)}
            className="underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
          >
            Back to {title}
          </Link>
        )}
        {siteUrl && (
          <a
            href={siteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring"
          >
            Read on AniList
          </a>
        )}
      </footer>
    </div>
  );
}

export function ReviewPageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="shimmer h-3 w-24 rounded-[2px]" />
      <div className="mt-6 flex items-center gap-4">
        <div className="shimmer h-24 w-16 rounded-[2px]" />
        <div className="flex-1 space-y-3">
          <div className="shimmer h-3 w-16 rounded-[2px]" />
          <div className="shimmer h-8 w-3/4 rounded-[2px]" />
        </div>
      </div>
      <div className="mt-8 space-y-3">
        <div className="shimmer h-4 w-full rounded-[2px]" />
        <div className="shimmer h-4 w-11/12 rounded-[2px]" />
        <div className="shimmer h-4 w-4/5 rounded-[2px]" />
      </div>
    </div>
  );
}
