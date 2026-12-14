import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  ThreadListSection,
  ThreadListSkeleton,
} from "@/features/anime/components/community/thread-index";
import { parsePageParam } from "@/lib/page-params";

import type { ThreadSortParam } from "@/features/anime/anime-queries";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Forum threads",
  description: "Discussions, challenges, and announcements from the AniList forums.",
  alternates: { canonical: "/threads" },
  robots: { index: false, follow: true },
};

function parseSort(value: string | string[] | undefined): ThreadSortParam {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "viewed" ? "viewed" : "replied";
}

export default function ThreadsPage({ searchParams }: PageProps<"/threads">) {
  return (
    <ErrorBoundary title="Threads failed to load">
      <Suspense fallback={<ThreadListSkeleton />}>
        {searchParams.then((sp) => (
          <PageTransition>
            <ThreadListSection
              sort={parseSort(sp["sort"])}
              page={parsePageParam(sp["page"], 100)}
            />
          </PageTransition>
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
