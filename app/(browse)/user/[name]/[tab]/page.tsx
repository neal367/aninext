import { notFound } from "next/navigation";
import { Suspense } from "react";

import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { getUserTabMetadata } from "@/features/anime/anime-metadata";
import {
  ActivityFeedSkeleton,
  UserActivitySection,
} from "@/features/anime/components/community/activity-feed";
import {
  UserFavouritesSection,
  UserFavouritesSkeleton,
} from "@/features/anime/components/user/user-favourites";
import { UserTabSkeleton } from "@/features/anime/components/user/user-tab-skeleton";
import { parseActivityType } from "@/features/anime/lib/user-activity";
import { parseUserTab } from "@/features/anime/lib/user-tabs";
import { parsePageParam } from "@/lib/page-params";
import { userActivityHref } from "@/lib/routes";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/user/[name]/[tab]">, "params">): Promise<Metadata> {
  const { name, tab } = await params;
  const parsed = parseUserTab(tab);
  if (!parsed) notFound();
  return getUserTabMetadata(name, parsed);
}

export default function UserTabPage({ params, searchParams }: PageProps<"/user/[name]/[tab]">) {
  return (
    <Suspense fallback={<UserTabSkeleton />}>
      {Promise.all([params, searchParams]).then(([{ name, tab }, sp]) => {
        const parsed = parseUserTab(tab);
        if (!parsed) notFound();

        if (parsed === "activity") {
          return (
            <PageTransition>
              <ErrorBoundary title="Activity failed to load">
                <RevealSuspense fallback={<ActivityFeedSkeleton />}>
                  <UserActivitySection
                    name={name}
                    type={parseActivityType(sp["type"])}
                    page={parsePageParam(sp["page"], 100)}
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
                <UserFavouritesSection name={name} page={parsePageParam(sp["page"], 500)} />
              </RevealSuspense>
            </ErrorBoundary>
          </PageTransition>
        );
      })}
    </Suspense>
  );
}
