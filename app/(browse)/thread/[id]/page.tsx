import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { getThread } from "@/features/anime/anime-queries";
import {
  ThreadDetailSection,
  ThreadDetailSkeleton,
} from "@/features/anime/components/community/thread-detail";
import { parseEntityId } from "@/features/anime/lib/entity";
import { stripHtml } from "@/features/anime/lib/media-helpers";

import type { Metadata } from "next";

function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d+$/.test(raw)) return 1;
  return Math.min(500, Math.max(1, Number(raw)));
}

export async function generateMetadata({
  params,
}: Pick<PageProps<"/thread/[id]">, "params">): Promise<Metadata> {
  const { id } = await params;
  const threadId = parseEntityId(id);
  if (threadId === null) return {};

  try {
    const data = await getThread(threadId);
    if (!data) return {};
    const description = stripHtml(data.thread.body)?.slice(0, 160);
    return {
      title: data.thread.title,
      ...(description ? { description } : {}),
      alternates: { canonical: `/thread/${threadId}` },
    };
  } catch {
    return {};
  }
}

export default function ThreadPage({ params, searchParams }: PageProps<"/thread/[id]">) {
  return (
    <ErrorBoundary title="Thread failed to load">
      <Suspense fallback={<ThreadDetailSkeleton />}>
        {Promise.all([params, searchParams]).then(([{ id }, sp]) => (
          <PageTransition>
            <ThreadDetailSection id={parseEntityId(id)} page={parsePage(sp["page"])} />
          </PageTransition>
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
