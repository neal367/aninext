import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  ActivityFeedSection,
  ActivityFeedSkeleton,
} from "@/features/anime/components/community/activity-feed";
import { CommunityHeader } from "@/features/anime/components/community/community-nav";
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
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <PageTransition>
        <CommunityHeader
          active="activity"
          title="Community"
          description="Posts and list updates from across AniList, newest first."
        />

        <ErrorBoundary title="Activity failed to load">
          <RevealSuspense fallback={<ActivityFeedSkeleton embedded />}>
            {searchParams.then((sp) => (
              <ActivityFeedSection
                embedded
                type={parseType(sp["type"])}
                page={parsePageParam(sp["page"], 100)}
                hrefFor={(options) => activityHref(options)}
              />
            ))}
          </RevealSuspense>
        </ErrorBoundary>
      </PageTransition>
    </div>
  );
}
