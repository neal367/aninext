import { ActivityIcon, ExternalLinkIcon, MessageSquareIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Crossfade } from "@/components/ui/crossfade";
import { MediaImage } from "@/components/ui/media-image";
import { Skeleton } from "@/components/ui/skeleton";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getActivityFeed, getUserId } from "@/features/anime/anime-queries";
import { formatCount } from "@/features/anime/lib/entity-format";
import { formatFormat } from "@/features/anime/lib/labels";
import {
  getCover,
  getTitle,
  isSafeExternalUrl,
  stripHtml,
} from "@/features/anime/lib/media-helpers";
import { formatReviewDate } from "@/features/anime/lib/review-format";
import { safeRead } from "@/features/anime/lib/safe-read";
import { mediaHref, userHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { EmptyState } from "../shared/empty-state";

import type { ActivityItem, ActivityTypeParam, ActivityUser } from "@/features/anime/types/anime";
import type { Route } from "next";

type ActivityHrefFn = (options: { type: ActivityTypeParam; page: number }) => Route<string>;

const TYPE_TABS: { value: ActivityTypeParam; label: string }[] = [
  { value: "all", label: "All" },
  { value: "text", label: "Posts" },
  { value: "list", label: "List updates" },
];

export async function ActivityFeedSection({
  userId,
  type,
  page,
  eyebrow,
  title,
  description,
  hrefFor,
  embedded = false,
}: {
  userId?: number | undefined;
  type: ActivityTypeParam;
  page: number;
  eyebrow?: string | undefined;
  title?: string | undefined;
  description?: string | undefined;
  hrefFor: ActivityHrefFn;
  /** The community route owns the container and header; user tabs keep theirs. */
  embedded?: boolean | undefined;
}) {
  const result = await safeRead(() => getActivityFeed({ userId, type, page }));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;

  const { items, pageInfo } = result.data;
  const totalPages = Math.max(1, Math.ceil(pageInfo.total / 25));
  const tabClass =
    "inline-flex min-h-9 items-center rounded-[2px] px-3 font-mono text-[0.6875rem] uppercase tracking-[0.12em] transition-colors focus-ring";
  const linkClass =
    "inline-flex min-h-9 items-center rounded-[2px] font-mono text-[0.75rem] uppercase tracking-[0.12em] underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring text-muted-foreground";

  const content = (
    <>
      <div
        role="group"
        aria-label="Activity type"
        className={cn(
          "header-offset sticky top-14 z-30 inline-flex rounded-[2px] border border-border-soft bg-background/85 p-0.5 shadow-sm backdrop-blur-2xl",
          embedded ? "mt-8" : "mt-6",
        )}
      >
        {TYPE_TABS.map((tab) => (
          <Link
            key={tab.value}
            href={hrefFor({ type: tab.value, page: 1 })}
            scroll={false}
            {...(type === tab.value ? { "aria-current": "page" as const } : {})}
            className={cn(
              tabClass,
              type === tab.value
                ? "bg-signal text-signal-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            icon={ActivityIcon}
            title="No public activity"
            description="Nothing public here yet, or the list is private."
          />
        </div>
      ) : (
        <Crossfade key={`${type}-${page}`} name="activity-list">
          <div className="mt-6 grid grid-cols-1 gap-x-10 gap-y-1 xl:grid-cols-2">
            {items.map((item) => (
              <div key={item.id} className="rounded-[2px] transition-colors hover:bg-surface-1/40">
                <ActivityRow item={item} />
              </div>
            ))}
          </div>
        </Crossfade>
      )}

      {!(page <= 1 && !pageInfo.hasNextPage) && (
        <nav
          aria-label="Activity pages"
          className="mt-8 flex items-center justify-between pt-4 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
        >
          {page > 1 ? (
            <Link
              href={hrefFor({ type, page: page - 1 })}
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
              href={hrefFor({ type, page: page + 1 })}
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
    </>
  );

  if (embedded) return content;

  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <header>
        {eyebrow && (
          <p className="font-mono text-[0.75rem] uppercase tracking-[0.16em] text-signal">
            {eyebrow}
          </p>
        )}
        {title && <h1 className="display text-[clamp(2.4rem,6vw,4rem)]">{title}</h1>}
        {description && (
          <p className="mt-3 max-w-xl text-[0.95rem] leading-7 text-pretty text-muted-foreground">
            {description}
          </p>
        )}
      </header>
      {content}
    </div>
  );
}

export async function UserActivitySection({
  name,
  type,
  page,
  hrefFor,
}: {
  name: string | null;
  type: ActivityTypeParam;
  page: number;
  hrefFor: ActivityHrefFn;
}) {
  if (name === null) notFound();

  const profile = await safeRead(() => getUserId(name));
  if ("error" in profile) return <SourceErrorPanel info={profile.error} />;
  if (!profile.data) notFound();

  return (
    <ActivityFeedSection
      userId={profile.data.id}
      type={type}
      page={page}
      eyebrow={profile.data.name}
      title="Recent activity"
      hrefFor={hrefFor}
    />
  );
}

function ActivityRow({ item }: { item: ActivityItem }) {
  const when = formatReviewDate(item.createdAt);
  const site = isSafeExternalUrl(item.siteUrl) ? item.siteUrl : undefined;

  return (
    <article className="py-4">
      <div className="flex items-center gap-2.5">
        <ActivityAvatar user={item.user} />
        <Link
          href={userHref(item.user.name)}
          className="row-name transition-colors hover:text-signal focus-ring"
        >
          {item.user.name}
        </Link>
        {when && (
          <span className="font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-muted-foreground">
            {when}
          </span>
        )}
        <span className="ml-auto flex shrink-0 items-center gap-3 font-mono text-[0.6875rem] tabular-nums text-muted-foreground">
          <span>{formatCount(item.likeCount)} ♥</span>
          <span className="inline-flex items-center gap-1">
            <MessageSquareIcon className="size-3" /> {formatCount(item.replyCount)}
          </span>
          {site && (
            <a
              href={site}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="View on AniList"
              className="transition-colors hover:text-signal focus-ring"
            >
              <ExternalLinkIcon className="size-3.5" />
            </a>
          )}
        </span>
      </div>

      {item.kind === "text" ? (
        <p className="mt-2 line-clamp-6 whitespace-pre-wrap break-words text-[0.9375rem] leading-7 text-pretty text-foreground/85">
          {stripHtml(item.text)}
        </p>
      ) : (
        <ListActivityBody item={item} />
      )}
    </article>
  );
}

function ListActivityBody({ item }: { item: Extract<ActivityItem, { kind: "list" }> }) {
  const media = item.media;
  if (!media) {
    return (
      <p className="mt-2 text-[0.9375rem] leading-7 text-pretty text-foreground/85">
        {item.status} {item.progress}
      </p>
    );
  }

  const title = getTitle(media.title);
  const cover = getCover(media.coverImage, "medium");
  const meta = [media.format ? formatFormat(media.format) : undefined, item.status, item.progress]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link href={mediaHref(media)} className="group mt-2 flex items-center gap-3 focus-ring">
      <div className="relative h-14 w-10 shrink-0 overflow-hidden rounded-[2px] bg-surface-2">
        {cover && <MediaImage src={cover} alt={title} fill sizes="40px" className="object-cover" />}
      </div>
      <div className="min-w-0">
        <p className="row-title transition-colors group-hover:text-signal">{title}</p>
        <p className="row-sub">{meta}</p>
      </div>
    </Link>
  );
}

function ActivityAvatar({ user }: { user: ActivityUser }) {
  return (
    <Link href={userHref(user.name)} className="shrink-0 focus-ring" aria-label={user.name}>
      <div className="relative size-8 overflow-hidden rounded-full bg-surface-2">
        {user.avatar?.medium ? (
          <MediaImage
            src={user.avatar.medium}
            alt={user.name}
            fill
            sizes="32px"
            className="object-cover"
          />
        ) : (
          <span className="flex size-full items-center justify-center font-mono text-[0.75rem] text-muted-foreground">
            {user.name.charAt(0)}
          </span>
        )}
      </div>
    </Link>
  );
}

export function ActivityFeedSkeleton({ embedded = false }: { embedded?: boolean } = {}) {
  const content = (
    <>
      <div className={embedded ? "mt-8" : "mt-6"}>
        <div className="shimmer h-9 w-64 rounded-[2px]" />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-x-10 gap-y-5 xl:grid-cols-2">
        {Array.from({ length: 10 }).map((_, index) => (
          <div key={index} className="flex items-center gap-3">
            <Skeleton className="size-8 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-1/3" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          </div>
        ))}
      </div>
    </>
  );

  if (embedded) return content;

  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="shimmer h-14 w-56 rounded-[2px]" />
      <div className="shimmer mt-4 h-4 w-full max-w-xl rounded-[2px]" />
      {content}
    </div>
  );
}
