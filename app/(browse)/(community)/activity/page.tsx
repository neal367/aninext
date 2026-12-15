import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  ActivityFeedSection,
  ActivityFeedSkeleton,
} from "@/features/anime/components/community/activity-feed";
import { CommunityNav } from "@/features/anime/components/community/community-nav";
import { parsePageParam } from "@/lib/page-params";
import { activityHref } from "@/lib/routes";

import type { ActivityTypeParam } from "@/features/anime/types/anime";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Community activity",
  description: "The latest posts and list updates from the AniList community.",
  alternates: { canonical: "/activity" },
  robots: { index: false, follow: true },
};

function parseType(value: string | string[] | undefined): ActivityTypeParam {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "text" || raw === "list" ? raw : "all";
}

export default function ActivityPage({ searchParams }: PageProps<"/activity">) {
  return (
    <ErrorBoundary title="Activity failed to load">
      <PageTransition>
        <RevealSuspense fallback={<ActivityFeedSkeleton />}>
          {searchParams.then((sp) => (
            <ActivityFeedSection
              type={parseType(sp["type"])}
              page={parsePageParam(sp["page"], 100)}
              title="Community"
              description="Posts and list updates from across AniList, newest first."
              nav={<CommunityNav active="activity" />}
              hrefFor={(options) => activityHref(options)}
            />
          ))}
        </RevealSuspense>
      </PageTransition>
    </ErrorBoundary>
  );
}
