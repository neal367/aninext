import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  ActivityFeedSkeleton,
  UserActivitySection,
} from "@/features/anime/components/community/activity-feed";
import { userActivityHref } from "@/lib/routes";

import type { ActivityTypeParam } from "@/features/anime/types/anime";
import type { Metadata } from "next";

function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d+$/.test(raw)) return 1;
  return Math.min(100, Math.max(1, Number(raw)));
}

function parseType(value: string | string[] | undefined): ActivityTypeParam {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "text" || raw === "list" ? raw : "all";
}

export async function generateMetadata({
  params,
}: Pick<PageProps<"/user/[name]/activity">, "params">): Promise<Metadata> {
  const { name } = await params;
  return {
    title: `${name} activity`,
    description: `Recent public posts and list updates by ${name}.`,
    alternates: { canonical: `/user/${encodeURIComponent(name)}/activity` },
    robots: { index: false, follow: true },
  };
}

export default function UserActivityPage({
  params,
  searchParams,
}: PageProps<"/user/[name]/activity">) {
  return (
    <ErrorBoundary title="Activity failed to load">
      <Suspense fallback={<ActivityFeedSkeleton />}>
        {Promise.all([params, searchParams]).then(([{ name }, sp]) => (
          <PageTransition>
            <UserActivitySection
              name={name}
              type={parseType(sp["type"])}
              page={parsePage(sp["page"])}
              hrefFor={(options) => userActivityHref(name, options)}
            />
          </PageTransition>
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
