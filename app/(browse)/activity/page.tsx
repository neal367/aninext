import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  ActivityFeedSection,
  ActivityFeedSkeleton,
} from "@/features/anime/components/community/activity-feed";
import { activityHref } from "@/lib/routes";

import type { ActivityTypeParam } from "@/features/anime/types/anime";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Community activity",
  description: "The latest posts and list updates from the AniList community.",
  alternates: { canonical: "/activity" },
  robots: { index: false, follow: true },
};

function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d+$/.test(raw)) return 1;
  return Math.min(100, Math.max(1, Number(raw)));
}

function parseType(value: string | string[] | undefined): ActivityTypeParam {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "text" || raw === "list" ? raw : "all";
}

export default function ActivityPage({ searchParams }: PageProps<"/activity">) {
  return (
    <ErrorBoundary title="Activity failed to load">
      <Suspense fallback={<ActivityFeedSkeleton />}>
        {searchParams.then((sp) => (
          <PageTransition>
            <ActivityFeedSection
              type={parseType(sp["type"])}
              page={parsePage(sp["page"])}
              eyebrow="Community"
              title="Activity"
              description="Posts and list updates from across AniList, newest first."
              hrefFor={(options) => activityHref(options)}
            />
          </PageTransition>
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
