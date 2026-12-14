import Link from "next/link";
import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  ActivityFeedSection,
  ActivityFeedSkeleton,
} from "@/features/anime/components/community/activity-feed";
import { parsePageParam } from "@/lib/page-params";
import { activityHref, reviewsHref, threadsHref } from "@/lib/routes";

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
      <Suspense fallback={<ActivityFeedSkeleton />}>
        {searchParams.then((sp) => (
          <PageTransition>
            <nav
              aria-label="Community sections"
              className="mb-2 flex flex-wrap gap-x-5 gap-y-2 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
            >
              <Link
                href={reviewsHref(1)}
                className="inline-flex min-h-10 items-center transition-colors hover:text-foreground focus-ring"
              >
                Reviews
              </Link>
              <Link
                href={threadsHref()}
                className="inline-flex min-h-10 items-center transition-colors hover:text-foreground focus-ring"
              >
                Threads
              </Link>
            </nav>
            <ActivityFeedSection
              type={parseType(sp["type"])}
              page={parsePageParam(sp["page"], 100)}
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
