import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  ActivityFeedSkeleton,
  UserActivitySection,
} from "@/features/anime/components/community/activity-feed";
import {
  UserFavouritesSection,
  UserFavouritesSkeleton,
} from "@/features/anime/components/user/user-favourites";
import { parsePageParam } from "@/lib/page-params";
import { userActivityHref } from "@/lib/routes";

import type { UserTab } from "@/features/anime/lib/user-tabs";
import type { ActivityTypeParam } from "@/features/anime/types/anime";

function parseActivityType(value: string | string[] | undefined): ActivityTypeParam {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "text" || raw === "list" ? raw : "all";
}

export function UserTabView({
  name,
  tab,
  searchParams,
}: {
  name: string;
  tab: UserTab;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  if (tab === "activity") {
    return (
      <PageTransition>
        <ErrorBoundary title="Activity failed to load">
          <RevealSuspense fallback={<ActivityFeedSkeleton />}>
            <UserActivitySection
              name={name}
              type={parseActivityType(searchParams["type"])}
              page={parsePageParam(searchParams["page"], 100)}
              hrefFor={(options) => userActivityHref(name, options)}
            />
          </RevealSuspense>
        </ErrorBoundary>
      </PageTransition>
    );
  }
  return (
    <PageTransition>
      <ErrorBoundary title="Favourites failed to load">
        <RevealSuspense fallback={<UserFavouritesSkeleton />}>
          <UserFavouritesSection name={name} page={parsePageParam(searchParams["page"], 500)} />
        </RevealSuspense>
      </ErrorBoundary>
    </PageTransition>
  );
}

export function UserTabSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="shimmer h-4 w-24 rounded-[2px]" />
      <div className="shimmer mt-4 h-12 w-64 rounded-[2px]" />
      <div className="mt-8 space-y-0.5">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 py-4">
            <div className="shimmer size-10 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="shimmer h-3.5 w-2/5 rounded-[2px]" />
              <div className="shimmer h-2.5 w-3/5 rounded-[2px]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
