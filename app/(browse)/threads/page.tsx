import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { CommunityNav } from "@/features/anime/components/community/community-nav";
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
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <PageTransition>
        <header>
          <h1 className="display text-[clamp(2.4rem,6vw,4rem)]">Threads</h1>
          <p className="mt-3 max-w-xl text-[0.95rem] leading-7 text-muted-foreground">
            Discussions, challenges, and announcements from the AniList forums.
          </p>
          <div className="mt-5 sm:mt-6">
            <CommunityNav active="threads" />
          </div>
        </header>

        <ErrorBoundary title="Threads failed to load">
          <RevealSuspense fallback={<ThreadListSkeleton />}>
            {searchParams.then((sp) => (
              <ThreadListSection
                sort={parseSort(sp["sort"])}
                page={parsePageParam(sp["page"], 100)}
              />
            ))}
          </RevealSuspense>
        </ErrorBoundary>
      </PageTransition>
    </div>
  );
}
