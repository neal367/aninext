import { ListIcon } from "lucide-react";
import Link from "next/link";

import { Crossfade } from "@/components/ui/crossfade";
import { ScrollActiveNav } from "@/components/ui/scroll-active-nav";
import { Skeleton } from "@/components/ui/skeleton";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getUserListBundle } from "@/features/anime/anime-queries";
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
import { cn } from "@/lib/utils";

import { EmptyState } from "../shared/empty-state";
import { SectionHeader } from "../shared/section-header";
import { UserCustomLists } from "./user-custom-lists";
import { UserListRow } from "./user-list-row";

import type { UserListPage } from "@/features/anime/types/anime";

export async function UserListsSection({
  name,
  listParams,
}: {
  name: string;
  listParams: UserListParams;
}) {
  const result = await safeRead(() =>
    getUserListBundle(
      name,
      userListTypeToApi(listParams.type),
      userListStatusToApi(listParams.status),
      listParams.page,
      25,
      userListSortToApi(listParams.sort),
    ),
  );
  if ("error" in result) return <SourceErrorPanel info={result.error} />;

  return (
    <>
      <UserLists name={name} listParams={listParams} data={result.data.list} />
      <UserCustomLists custom={result.data.customLists} />
    </>
  );
}

function UserLists({
  name,
  listParams,
  data,
}: {
  name: string;
  listParams: UserListParams;
  data: UserListPage;
}) {
  const typeLabel = listParams.type === "anime" ? "Anime" : "Manga";
  const statusLabel =
    USER_LIST_STATUS_TABS.find((tab) => tab.value === listParams.status)?.label[listParams.type] ??
    listParams.status;

  return (
    <section id="lists" aria-label={`${typeLabel} list`} className="scroll-mt-32 pt-12">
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
              href={userListHref(name, { type, status: "current", page: 1, sort: listParams.sort })}
              scroll={false}
              {...(listParams.type === type ? { "aria-current": "page" as const } : {})}
              className={cn(
                "inline-flex min-h-8 items-center rounded-[2px] px-3 font-mono text-[0.6875rem] uppercase tracking-[0.12em] transition-colors focus-ring",
                listParams.type === type
                  ? "bg-signal text-signal-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {type === "anime" ? "Anime" : "Manga"}
            </Link>
          ))}
        </div>
      </div>

      <ScrollActiveNav
        role="group"
        aria-label="List status"
        className="no-scrollbar mt-4 flex gap-4 overflow-x-auto max-sm:[mask-image:linear-gradient(to_right,black_88%,transparent)]"
      >
        {USER_LIST_STATUS_TABS.map(({ value, label }) => (
          <StatusTab
            key={value}
            name={name}
            type={listParams.type}
            sort={listParams.sort}
            value={value}
            label={label[listParams.type]}
            active={listParams.status === value}
          />
        ))}
      </ScrollActiveNav>

      <div
        role="group"
        aria-label="List sort"
        className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1"
      >
        <span className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
          Sort
        </span>
        {USER_LIST_SORT_TABS.map((tab) => (
          <Link
            key={tab.value}
            href={userListHref(name, { ...listParams, sort: tab.value, page: 1 })}
            scroll={false}
            {...(listParams.sort === tab.value ? { "aria-current": "page" as const } : {})}
            className={cn(
              "font-mono text-[0.6875rem] uppercase tracking-[0.1em] underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring",
              listParams.sort === tab.value ? "text-signal" : "text-muted-foreground",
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
        <Crossfade
          key={`${listParams.type}-${listParams.status}-${listParams.sort}-${listParams.page}`}
          name="user-lists"
        >
          <div className="mt-2 space-y-0.5">
            {data.entries.map((entry) => (
              <UserListRow key={entry.id} entry={entry} type={listParams.type} />
            ))}
          </div>
        </Crossfade>
      )}

      {!(listParams.page <= 1 && !data.pageInfo.hasNextPage) && (
        <nav
          aria-label="List pages"
          className="mt-8 flex items-center justify-between pt-4 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
        >
          {listParams.page > 1 ? (
            <Link
              href={userListHref(name, { ...listParams, page: listParams.page - 1 })}
              transitionTypes={["nav-back"]}
              className="inline-flex min-h-9 items-center underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring"
            >
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span>Page {listParams.page}</span>
          {data.pageInfo.hasNextPage ? (
            <Link
              href={userListHref(name, { ...listParams, page: listParams.page + 1 })}
              transitionTypes={["nav-forward"]}
              className="inline-flex min-h-9 items-center underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring"
            >
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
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
      scroll={false}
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

export function UserListsSkeleton() {
  return (
    <section aria-label="User list" className="pt-12">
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
