import { ListIcon } from "lucide-react";
import Link from "next/link";

import { MediaImage } from "@/components/ui/media-image";
import { Skeleton } from "@/components/ui/skeleton";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getUserList } from "@/features/anime/anime-queries";
import { formatFuzzyDate } from "@/features/anime/lib/entity-format";
import { formatFormat } from "@/features/anime/lib/labels";
import { getCover, getTitle } from "@/features/anime/lib/media-helpers";
import { safeRead } from "@/features/anime/lib/safe-read";
import {
  USER_LIST_SORT_TABS,
  USER_LIST_STATUS_TABS,
  userListHref,
  userListSortToApi,
  userListStatusToApi,
  userListTypeToApi,
  type UserListParams,
  type UserListStatusParam,
  type UserListType,
} from "@/features/anime/lib/user-profile";
import { mediaHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { EmptyState } from "../shared/empty-state";
import { MediaScore } from "../shared/media-score";
import { SectionHeader } from "../shared/section-header";

import type { UserListEntry, UserListPage } from "@/features/anime/types/anime";

export async function UserListsSection({ name, params }: { name: string; params: UserListParams }) {
  const result = await safeRead(() =>
    getUserList(
      name,
      userListTypeToApi(params.type),
      userListStatusToApi(params.status),
      params.page,
      25,
      userListSortToApi(params.sort),
    ),
  );
  if ("error" in result) return <SourceErrorPanel info={result.error} />;

  return <UserLists name={name} params={params} data={result.data} />;
}

function UserLists({
  name,
  params,
  data,
}: {
  name: string;
  params: UserListParams;
  data: UserListPage;
}) {
  const typeLabel = params.type === "anime" ? "Anime" : "Manga";
  const statusLabel =
    USER_LIST_STATUS_TABS.find((tab) => tab.value === params.status)?.label[params.type] ??
    params.status;

  return (
    <section aria-label={`${typeLabel} list`} className="rule pt-12">
      <SectionHeader
        title={`${typeLabel} list`}
        description={`${statusLabel} · showing ${data.entries.length}`}
      />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div
          role="group"
          aria-label="List type"
          className="inline-flex rounded-[2px] border border-border-soft p-0.5"
        >
          {(["anime", "manga"] as const).map((type) => (
            <Link
              key={type}
              href={userListHref(name, { type, status: "current", page: 1, sort: params.sort })}
              {...(params.type === type ? { "aria-current": "page" as const } : {})}
              className={cn(
                "inline-flex min-h-8 items-center rounded-[2px] px-3 font-mono text-[0.6875rem] uppercase tracking-[0.12em] transition-colors focus-ring",
                params.type === type
                  ? "bg-signal text-white"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {type === "anime" ? "Anime" : "Manga"}
            </Link>
          ))}
        </div>
      </div>

      <div
        role="group"
        aria-label="List status"
        className="no-scrollbar mt-4 flex gap-4 overflow-x-auto border-b border-border-soft max-sm:[mask-image:linear-gradient(to_right,black_88%,transparent)]"
      >
        {USER_LIST_STATUS_TABS.map(({ value, label }) => (
          <StatusTab
            key={value}
            name={name}
            type={params.type}
            sort={params.sort}
            value={value}
            label={label[params.type]}
            active={params.status === value}
          />
        ))}
      </div>

      <div
        role="group"
        aria-label="List sort"
        className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1"
      >
        <span className="font-mono text-[0.625rem] uppercase tracking-[0.14em] text-muted-foreground">
          Sort
        </span>
        {USER_LIST_SORT_TABS.map((tab) => (
          <Link
            key={tab.value}
            href={userListHref(name, { ...params, sort: tab.value, page: 1 })}
            {...(params.sort === tab.value ? { "aria-current": "page" as const } : {})}
            className={cn(
              "font-mono text-[0.6875rem] uppercase tracking-[0.1em] underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring",
              params.sort === tab.value ? "text-signal" : "text-muted-foreground",
            )}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      {data.entries.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={ListIcon}
            title="No public entries"
            description={`This ${typeLabel.toLowerCase()} list is empty or private.`}
          />
        </div>
      ) : (
        <div className="mt-2 divide-y divide-border-soft border-b border-border-soft">
          {data.entries.map((entry) => (
            <UserListRow key={entry.id} entry={entry} type={params.type} />
          ))}
        </div>
      )}

      <nav
        aria-label="List pages"
        className="mt-8 flex items-center justify-between border-t border-border-soft pt-4 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
      >
        {params.page > 1 ? (
          <Link
            href={userListHref(name, { ...params, page: params.page - 1 })}
            className="underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
          >
            Previous
          </Link>
        ) : (
          <span />
        )}
        <span>Page {params.page}</span>
        {data.pageInfo.hasNextPage ? (
          <Link
            href={userListHref(name, { ...params, page: params.page + 1 })}
            className="underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
          >
            Next
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </section>
  );
}

function StatusTab({
  name,
  type,
  sort,
  value,
  label,
  active,
}: {
  name: string;
  type: UserListType;
  sort: UserListParams["sort"];
  value: UserListStatusParam;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={userListHref(name, { type, sort, status: value, page: 1 })}
      {...(active ? { "aria-current": "page" as const } : {})}
      className={cn(
        "relative shrink-0 border-b px-0.5 pb-2 font-mono text-[0.75rem] uppercase tracking-[0.12em] transition-colors",
        active
          ? "border-signal text-foreground"
          : "border-transparent text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
}

function UserListRow({ entry, type }: { entry: UserListEntry; type: UserListType }) {
  const media = entry.media;
  if (!media) return null;

  const title = getTitle(media.title);
  const cover = getCover(media.coverImage, "medium");
  const total = type === "anime" ? media.episodes : media.chapters;
  const unit = type === "anime" ? "episodes" : "chapters";
  const progress = total ? `${entry.progress} / ${total} ${unit}` : `${entry.progress} ${unit}`;
  const volumes =
    type === "manga" && entry.progressVolumes
      ? media.volumes
        ? `${entry.progressVolumes} / ${media.volumes} volumes`
        : `${entry.progressVolumes} volumes`
      : undefined;
  const started = formatFuzzyDate(entry.startedAt);
  const completed = formatFuzzyDate(entry.completedAt);
  const dateRange = started && completed ? `${started} – ${completed}` : (completed ?? started);
  const repeat =
    entry.repeat !== undefined && entry.repeat > 0
      ? `${type === "anime" ? "Rewatched" : "Reread"} ×${entry.repeat}`
      : undefined;
  const meta = [
    media.format ? formatFormat(media.format) : undefined,
    progress,
    volumes,
    repeat,
    dateRange,
  ]
    .filter(Boolean)
    .join(" · ");
  const score = entry.score !== undefined && entry.score > 0 ? entry.score : undefined;

  return (
    <Link href={mediaHref(media)} className="group flex items-center gap-4 py-3 focus-ring">
      <div className="relative h-16 w-11 shrink-0 overflow-hidden rounded-[2px] bg-surface-2">
        {cover ? (
          <MediaImage
            src={cover}
            alt={title}
            fill
            sizes="44px"
            className="object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
          />
        ) : (
          <span className="flex h-full items-center justify-center p-1 text-center font-mono text-[0.625rem] uppercase text-muted-foreground">
            {title}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="row-title">{title}</p>
        <p className="row-sub">{meta}</p>
        {entry.notes && <p className="row-sub mt-0.5 line-clamp-1 italic">{entry.notes}</p>}
      </div>
      {score !== undefined && (
        <span className="flex shrink-0 items-baseline gap-1 font-mono text-[0.6875rem] text-muted-foreground">
          <MediaScore score={score * 10} className="text-[0.8125rem]" />
          <span>/10</span>
        </span>
      )}
    </Link>
  );
}

export function UserListsSkeleton() {
  return (
    <section aria-label="User list" className="rule pt-12">
      <div className="mb-6 border-b border-border-soft pb-4">
        <div className="shimmer h-8 w-40 rounded-[2px]" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-8 w-20" />
        <Skeleton className="h-8 w-20" />
      </div>
      <div className="mt-4 flex gap-4 border-b border-border-soft pb-2">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-3 w-16" />
        ))}
      </div>
      <div className="mt-2 divide-y divide-border-soft">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 py-3">
            <Skeleton className="h-16 w-11 shrink-0" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-1/2" />
              <Skeleton className="h-2.5 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
