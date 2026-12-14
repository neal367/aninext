import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  ThreadListSection,
  ThreadListSkeleton,
} from "@/features/anime/components/community/thread-index";

import type { ThreadSortParam } from "@/features/anime/anime-queries";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Forum threads",
  description: "Discussions, challenges, and announcements from the AniList forums.",
  alternates: { canonical: "/threads" },
  robots: { index: false, follow: true },
};

function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d+$/.test(raw)) return 1;
  return Math.min(100, Math.max(1, Number(raw)));
}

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
            <ThreadListSection sort={parseSort(sp["sort"])} page={parsePage(sp["page"])} />
          </PageTransition>
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
