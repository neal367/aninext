import { EyeIcon, ExternalLinkIcon, LockIcon, MessageSquareIcon, PinIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { MediaImage } from "@/components/ui/media-image";
import { Skeleton } from "@/components/ui/skeleton";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getThread } from "@/features/anime/anime-queries";
import { formatCount } from "@/features/anime/lib/entity-format";
import { getCover, getTitle, isSafeExternalUrl } from "@/features/anime/lib/media-helpers";
import { formatReviewDate, prepareThreadMarkdown } from "@/features/anime/lib/review-format";
import { safeRead } from "@/features/anime/lib/safe-read";
import { mediaHref, threadHref, threadsHref, userHref } from "@/lib/routes";

import { ReviewBody } from "./review-body";

import type { ThreadCommentItem } from "@/features/anime/types/anime";

export async function ThreadDetailSection({ id, page }: { id: number | null; page: number }) {
  if (id === null) notFound();

  const result = await safeRead(() => getThread(id, page));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  if (!result.data) notFound();

  const { thread, comments, pageInfo } = result.data;
  const totalPages = Math.max(1, Math.ceil(pageInfo.total / 25));
  const created = formatReviewDate(thread.createdAt);
  const site = isSafeExternalUrl(thread.siteUrl) ? thread.siteUrl : undefined;
  const linkClass =
    "font-mono text-[0.75rem] uppercase tracking-[0.12em] underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring text-muted-foreground";
  const backLinkClass =
    "font-mono text-[0.75rem] uppercase tracking-[0.12em] text-signal underline-offset-4 transition-colors hover:text-signal/80 hover:underline focus-ring";

  return (
    <div className="mx-auto w-full max-w-[980px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <Link href={threadsHref()} transitionTypes={["nav-back"]} className={backLinkClass}>
        ← All threads
      </Link>

      <header className="relative mt-5 overflow-hidden rounded-[3px] border border-border-soft/70 bg-surface-1/20 p-5 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,var(--signal-soft),transparent_58%)]"
        />
        <div className="relative flex flex-wrap items-center gap-2">
          {thread.isSticky && (
            <span className="inline-flex items-center gap-1 rounded-[2px] bg-signal px-1.5 py-0.5 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-signal-foreground">
              <PinIcon className="size-3" /> Pinned
            </span>
          )}
          {thread.isLocked && (
            <span className="inline-flex items-center gap-1 rounded-[2px] bg-surface-2 px-1.5 py-0.5 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-muted-foreground">
              <LockIcon className="size-3" /> Locked
            </span>
          )}
          {thread.categories.map((category) => (
            <span
              key={category.id}
              className="rounded-[2px] border border-border-soft px-1.5 py-0.5 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-muted-foreground"
            >
              {category.name}
            </span>
          ))}
        </div>

        <h1 className="display relative mt-3 text-[clamp(2rem,5vw,3.4rem)] leading-[1.05]">
          {thread.title}
        </h1>

        <div className="relative mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border-soft/60 pt-4 font-mono text-[0.75rem] uppercase tracking-[0.1em] text-muted-foreground">
          <Link
            href={userHref(thread.user.name)}
            className="text-foreground/80 underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring"
          >
            {thread.user.name}
          </Link>
          {created && <span>{created}</span>}
          <span className="inline-flex items-center gap-1">
            <EyeIcon className="size-3.5" /> {formatCount(thread.viewCount)}
          </span>
          <span className="inline-flex items-center gap-1">
            <MessageSquareIcon className="size-3.5" /> {formatCount(thread.replyCount)}
          </span>
          <span>{formatCount(thread.likeCount)} ♥</span>
          {site && (
            <a
              href={site}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 transition-colors hover:text-signal focus-ring"
            >
              AniList <ExternalLinkIcon className="size-3" />
            </a>
          )}
        </div>

        {thread.mediaCategories.length > 0 && (
          <div className="relative mt-4 flex flex-wrap gap-2">
            {thread.mediaCategories.slice(0, 6).map((media) => {
              const cover = getCover(media.coverImage, "medium");
              return (
                <Link
                  key={media.id}
                  href={mediaHref(media)}
                  className="group inline-flex items-center gap-2 rounded-[2px] border border-border-soft py-1 pl-1 pr-2.5 transition-colors hover:border-signal/60 focus-ring"
                >
                  <span className="relative h-9 w-7 overflow-hidden rounded-[2px] bg-surface-2">
                    {cover && (
                      <MediaImage src={cover} alt="" fill sizes="28px" className="object-cover" />
                    )}
                  </span>
                  <span className="max-w-48 truncate font-mono text-[0.6875rem] text-muted-foreground transition-colors group-hover:text-signal">
                    {getTitle(media.title)}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </header>

      <article className="mt-5 rounded-[3px] border border-border-soft/60 bg-surface-1/15 p-5 sm:p-8 [&>div]:mt-0">
        <ReviewBody body={prepareThreadMarkdown(thread.body)} />
      </article>

      <section aria-label="Comments" className="mt-10">
        <div className="flex items-center gap-4 border-b border-border-soft/70 pb-4">
          <h2 className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-muted-foreground">
            {formatCount(thread.replyCount)} replies
          </h2>
        </div>
        {comments.length === 0 ? (
          <p className="mt-5 text-[0.9375rem] text-muted-foreground">No replies yet.</p>
        ) : (
          <div className="mt-5 space-y-3">
            {comments.map((comment) => (
              <CommentBlock key={comment.id} comment={comment} />
            ))}
          </div>
        )}

        {!(page <= 1 && !pageInfo.hasNextPage) && (
          <nav
            aria-label="Comment pages"
            className="mt-8 flex items-center justify-between rounded-[2px] border border-border-soft/60 bg-surface-1/20 px-4 py-3 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
          >
            {page > 1 ? (
              <Link
                href={threadHref(thread.id, page - 1)}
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
                href={threadHref(thread.id, page + 1)}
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
      </section>
    </div>
  );
}

function CommentBlock({ comment }: { comment: ThreadCommentItem }) {
  const when = formatReviewDate(comment.createdAt);
  const site = isSafeExternalUrl(comment.siteUrl) ? comment.siteUrl : undefined;

  return (
    <article className="rounded-[3px] border border-border-soft/60 bg-surface-1/20 p-4 sm:p-5">
      <div className="flex items-center gap-2.5">
        <div className="relative size-8 shrink-0 overflow-hidden rounded-full bg-surface-2">
          {comment.user.avatar?.medium ? (
            <MediaImage
              src={comment.user.avatar.medium}
              alt={comment.user.name}
              fill
              sizes="32px"
              className="object-cover"
            />
          ) : (
            <span className="flex size-full items-center justify-center font-mono text-[0.75rem] text-muted-foreground">
              {comment.user.name.charAt(0)}
            </span>
          )}
        </div>
        <Link
          href={userHref(comment.user.name)}
          className="row-name transition-colors hover:text-signal focus-ring"
        >
          {comment.user.name}
        </Link>
        {when && (
          <span className="font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-muted-foreground">
            {when}
          </span>
        )}
        {comment.likeCount !== undefined && comment.likeCount > 0 && (
          <span className="ml-auto font-mono text-[0.6875rem] tabular-nums text-muted-foreground">
            {formatCount(comment.likeCount)} ♥
          </span>
        )}
        {site && (
          <a
            href={site}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="View comment on AniList"
            className="text-muted-foreground transition-colors hover:text-signal focus-ring"
          >
            <ExternalLinkIcon className="size-3.5" />
          </a>
        )}
      </div>
      <p className="mt-2 whitespace-pre-wrap break-words text-[0.9375rem] leading-7 text-pretty text-foreground/85">
        {comment.comment}
      </p>

      {comment.replies.length > 0 && (
        <div className="mt-4 space-y-3 rounded-[2px] border-l-2 border-signal/30 bg-background/30 py-1 pl-4 pr-2">
          {comment.replies.map((reply) => {
            const replyWhen = formatReviewDate(reply.createdAt);
            return (
              <article key={reply.id}>
                <div className="flex items-center gap-2">
                  <Link
                    href={userHref(reply.user.name)}
                    className="row-name text-[0.875rem] transition-colors hover:text-signal focus-ring"
                  >
                    {reply.user.name}
                  </Link>
                  {replyWhen && (
                    <span className="font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-muted-foreground">
                      {replyWhen}
                    </span>
                  )}
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words text-[0.875rem] leading-6 text-foreground/80">
                  {reply.comment}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </article>
  );
}

export function ThreadDetailSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[900px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="shimmer h-4 w-28 rounded-[2px]" />
      <div className="shimmer mt-6 h-14 w-3/4 rounded-[2px]" />
      <div className="mt-4 space-y-2">
        <div className="shimmer h-4 w-1/2 rounded-[2px]" />
        <div className="shimmer h-4 w-full rounded-[2px]" />
        <div className="shimmer h-4 w-5/6 rounded-[2px]" />
        <div className="shimmer h-4 w-2/3 rounded-[2px]" />
      </div>
      <div className="mt-12 space-y-4">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="flex gap-3">
            <Skeleton className="size-8 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-1/4" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
