import { EyeIcon, LockIcon, MessageSquareIcon, MessagesSquareIcon, PinIcon } from "lucide-react";
import Link from "next/link";

import { MediaImage } from "@/components/ui/media-image";
import { Skeleton } from "@/components/ui/skeleton";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getThreads, type ThreadSortParam } from "@/features/anime/anime-queries";
import { formatCount } from "@/features/anime/lib/entity-format";
import { getCover, getTitle } from "@/features/anime/lib/media-helpers";
import { formatReviewDate } from "@/features/anime/lib/review-format";
import { safeRead } from "@/features/anime/lib/safe-read";
import { mediaHref, threadHref, threadsHref, userHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { EmptyState } from "../shared/empty-state";

import type { ThreadSummary } from "@/features/anime/types/anime";

const SORT_TABS: { value: ThreadSortParam; label: string }[] = [
  { value: "replied", label: "Recently active" },
  { value: "viewed", label: "Most viewed" },
];

export async function ThreadListSection({ sort, page }: { sort: ThreadSortParam; page: number }) {
  const result = await safeRead(() => getThreads(sort, page));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;

  const { items, pageInfo } = result.data;
  const totalPages = Math.max(1, Math.ceil(pageInfo.total / 24));
  const linkClass =
    "font-mono text-[0.75rem] uppercase tracking-[0.12em] underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring text-muted-foreground";

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <header>
        <p className="font-mono text-[0.75rem] uppercase tracking-[0.16em] text-signal">
          Community
        </p>
        <h1 className="display mt-2 text-[clamp(2.4rem,6vw,4rem)]">Forum threads</h1>
        <p className="mt-3 max-w-xl text-[0.95rem] leading-7 text-muted-foreground">
          Discussions, challenges, and announcements from the AniList forums.
        </p>
      </header>

      <div
        role="group"
        aria-label="Thread sort"
        className="sticky top-[4.25rem] z-30 mt-6 inline-flex rounded-[2px] border border-border-soft bg-background/85 p-0.5 shadow-sm backdrop-blur-2xl"
      >
        {SORT_TABS.map((tab) => (
          <Link
            key={tab.value}
            href={threadsHref({ sort: tab.value, page: 1 })}
            {...(sort === tab.value ? { "aria-current": "page" as const } : {})}
            className={cn(
              "inline-flex min-h-8 items-center rounded-[2px] px-3 font-mono text-[0.6875rem] uppercase tracking-[0.12em] transition-colors focus-ring",
              sort === tab.value
                ? "bg-signal text-white"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="mt-10">
          <EmptyState icon={MessagesSquareIcon} title="No threads" />
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-x-10 border-t border-border-soft xl:grid-cols-2">
          {items.map((thread) => (
            <div key={thread.id} className="border-b border-border-soft">
              <ThreadRow thread={thread} />
            </div>
          ))}
        </div>
      )}

      <nav
        aria-label="Thread pages"
        className="mt-8 flex items-center justify-between border-t border-border-soft pt-4 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
      >
        {page > 1 ? (
          <Link
            href={threadsHref({ sort, page: page - 1 })}
            transitionTypes={["nav-forward"]}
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
            href={threadsHref({ sort, page: page + 1 })}
            transitionTypes={["nav-forward"]}
            className={linkClass}
          >
            Next
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}

function ThreadRow({ thread }: { thread: ThreadSummary }) {
  const when = formatReviewDate(thread.repliedAt ?? thread.updatedAt ?? thread.createdAt);

  return (
    <article className="py-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {thread.isSticky && (
              <span className="inline-flex items-center gap-1 rounded-[2px] bg-signal px-1.5 py-0.5 font-mono text-[0.625rem] uppercase tracking-[0.1em] text-white">
                <PinIcon className="size-3" /> Pinned
              </span>
            )}
            {thread.isLocked && (
              <span className="inline-flex items-center gap-1 rounded-[2px] bg-surface-2 px-1.5 py-0.5 font-mono text-[0.625rem] uppercase tracking-[0.1em] text-muted-foreground">
                <LockIcon className="size-3" /> Locked
              </span>
            )}
            {thread.categories.slice(0, 3).map((category) => (
              <span
                key={category.id}
                className="rounded-[2px] border border-border-soft px-1.5 py-0.5 font-mono text-[0.625rem] uppercase tracking-[0.1em] text-muted-foreground"
              >
                {category.name}
              </span>
            ))}
          </div>
          <Link
            href={threadHref(thread.id)}
            className="row-title mt-1.5 block text-[1.05rem] leading-snug transition-colors hover:text-signal focus-ring"
          >
            {thread.title}
          </Link>
          <p className="row-sub mt-1">
            <Link
              href={userHref(thread.user.name)}
              className="underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
            >
              {thread.user.name}
            </Link>
            {when ? ` · active ${when}` : ""}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1 font-mono text-[0.6875rem] tabular-nums text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <MessageSquareIcon className="size-3" /> {formatCount(thread.replyCount)}
          </span>
          <span className="inline-flex items-center gap-1">
            <EyeIcon className="size-3" /> {formatCount(thread.viewCount)}
          </span>
          <span>{formatCount(thread.likeCount)} ♥</span>
        </div>
      </div>

      {thread.mediaCategories.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {thread.mediaCategories.slice(0, 4).map((media) => {
            const cover = getCover(media.coverImage, "medium");
            return (
              <Link
                key={media.id}
                href={mediaHref(media)}
                className="group inline-flex items-center gap-2 rounded-[2px] border border-border-soft py-1 pl-1 pr-2.5 transition-colors hover:border-signal/60 focus-ring"
              >
                <span className="relative h-8 w-6 overflow-hidden rounded-[2px] bg-surface-2">
                  {cover && (
                    <MediaImage src={cover} alt="" fill sizes="24px" className="object-cover" />
                  )}
                </span>
                <span className="max-w-44 truncate font-mono text-[0.6875rem] text-muted-foreground transition-colors group-hover:text-foreground">
                  {getTitle(media.title)}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </article>
  );
}

export function ThreadListSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="shimmer h-4 w-24 rounded-[2px]" />
      <div className="shimmer mt-3 h-14 w-1/2 rounded-[2px]" />
      <div className="mt-10 space-y-5">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-3 w-1/4" />
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        ))}
      </div>
    </div>
  );
}
