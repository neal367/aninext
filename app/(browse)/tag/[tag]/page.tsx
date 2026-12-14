import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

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
    <Suspense fallback={<TagPageSkeleton />}>
      {params.then(({ tag }) => {
        const name = decodeTagParam(tag).trim().slice(0, MAX_TAG_CHARS);
        if (!name) notFound();
        return <TagView name={name} />;
      })}
    </Suspense>
  );
}

function TagView({ name }: { name: string }) {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-10 sm:px-7 sm:pt-14 lg:px-10">
      <header>
        <p className="font-mono text-[0.8125rem] uppercase tracking-[0.16em] text-signal">Tag</p>
        <h1 className="display mt-2 text-[clamp(2.8rem,8vw,6rem)]">Tagged: {name}</h1>
        <p className="mt-4 max-w-xl text-[0.95rem] leading-7 text-muted-foreground">
          Anime carrying the “{name}” tag, ranked by what is trending now.
        </p>
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[0.8125rem] uppercase tracking-[0.12em]">
          <Link
            href="/anime/trending"
            className="min-h-8 text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
          >
            Browse all anime
          </Link>
          <Link
            href={`/anime/trending?tag=${encodeURIComponent(name)}`}
            className="min-h-8 text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
          >
            Open with filters
          </Link>
        </div>
      </header>

      <div className="mt-8">
        <Suspense fallback={<MediaGridSkeleton count={20} />}>
          <AnimeResults
            collection="trending"
            filters={{ tag: [name] }}
            jsonLdName={`Tagged: ${name}`}
            jsonLdUrl={`${SITE_URL}/tag/${encodeURIComponent(name)}`}
          />
        </Suspense>
      </div>
    </div>
  );
}

function TagPageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-10 sm:px-7 sm:pt-14 lg:px-10">
      <div className="shimmer h-4 w-16 rounded-[2px]" />
      <div className="shimmer mt-4 h-14 w-3/4 rounded-[2px]" />
      <div className="shimmer mt-4 h-4 w-1/2 rounded-[2px]" />
      <div className="mt-8">
        <MediaGridSkeleton count={20} />
      </div>
    </div>
  );
}
