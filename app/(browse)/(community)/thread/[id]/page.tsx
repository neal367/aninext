import { notFound } from "next/navigation";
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
import { parsePageParam } from "@/lib/page-params";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/thread/[id]">, "params">): Promise<Metadata> {
  const { id } = await params;
  const threadId = parseEntityId(id);
  if (threadId === null) notFound();

  let data;
  try {
    data = await getThread(threadId);
  } catch {
    return {};
  }
  if (!data) notFound();
  const description = stripHtml(data.thread.body)?.slice(0, 160);
  return {
    title: data.thread.title,
    ...(description ? { description } : {}),
    alternates: { canonical: `/thread/${threadId}` },
  };
}

export default function ThreadPage({ params, searchParams }: PageProps<"/thread/[id]">) {
  return (
    <ErrorBoundary title="Thread failed to load">
      <Suspense fallback={<ThreadDetailSkeleton />}>
        {Promise.all([params, searchParams]).then(([{ id }, sp]) => (
          <PageTransition>
            <ThreadDetailSection id={parseEntityId(id)} page={parsePageParam(sp["page"], 500)} />
          </PageTransition>
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
