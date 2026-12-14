import Link from "next/link";
import { notFound } from "next/navigation";

import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { AnimeResults } from "@/features/anime/components/detail/anime-results";
import { MediaGridSkeleton } from "@/features/anime/components/shared/media-grid";
import { MAX_TAG_CHARS } from "@/features/anime/lib/filter-limits";
import { decodeTagParam } from "@/features/anime/lib/tag";
import { SITE_URL } from "@/lib/site";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/tag/[tag]">, "params">): Promise<Metadata> {
  const { tag } = await params;
  const name = decodeTagParam(tag).trim().slice(0, MAX_TAG_CHARS);
  if (!name) return {};

  return {
    title: `${name} anime`,
    description: `Anime tagged ${name}, ranked by what is trending now.`,
    alternates: { canonical: `/tag/${encodeURIComponent(name)}` },
  };
}

export default function TagPage({ params }: PageProps<"/tag/[tag]">) {
  return (
    <PageTransition>
      <ErrorBoundary title="Tag results failed to load">
        <RevealSuspense fallback={<TagPageSkeleton />}>
          {params.then(({ tag }) => {
            const name = decodeTagParam(tag).trim().slice(0, MAX_TAG_CHARS);
            if (!name) notFound();
            return <TagView name={name} />;
          })}
        </RevealSuspense>
      </ErrorBoundary>
    </PageTransition>
  );
}

function TagView({ name }: { name: string }) {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <header className="pb-4">
        <h1 className="display text-[clamp(2.4rem,6vw,4rem)]">Tagged: {name}</h1>
        <p className="mt-4 max-w-xl text-[0.95rem] leading-7 text-muted-foreground">
          Anime carrying the “{name}” tag, ranked by what is trending now.
        </p>
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[0.75rem] uppercase tracking-[0.12em]">
          <Link
            href="/anime/trending"
            className="inline-flex min-h-9 items-center rounded-[2px] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
          >
            Browse all anime
          </Link>
          <Link
            href={`/anime/trending?tag=${encodeURIComponent(name)}`}
            className="inline-flex min-h-9 items-center rounded-[2px] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
          >
            Open with filters
          </Link>
        </div>
      </header>

      <div className="mt-8">
        <ErrorBoundary title="Tag results failed to load">
          <RevealSuspense fallback={<MediaGridSkeleton count={20} />}>
            <AnimeResults
              collection="trending"
              filters={{ tag: [name] }}
              jsonLdName={`Tagged: ${name}`}
              jsonLdUrl={`${SITE_URL}/tag/${encodeURIComponent(name)}`}
            />
          </RevealSuspense>
        </ErrorBoundary>
      </div>
    </div>
  );
}

function TagPageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="pb-4">
        <div className="shimmer h-14 w-3/4 rounded-[2px]" />
        <div className="shimmer mt-4 h-4 w-1/2 rounded-[2px]" />
      </div>
      <div className="mt-8">
        <MediaGridSkeleton count={20} />
      </div>
    </div>
  );
}
