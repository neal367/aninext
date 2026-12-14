import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SourceErrorPanel } from "@/components/ui/source-error";
import { getGenreLanding } from "@/features/anime/anime-queries";
import { isGenre } from "@/features/anime/lib/genres";
import { safeRead } from "@/features/anime/lib/safe-read";

import { EmptyState } from "../shared/empty-state";
import { MediaCard } from "../shared/media-card";
import { MediaGridSkeleton } from "../shared/media-grid";
import { SectionHeader } from "../shared/section-header";

import type { GenreLanding } from "@/features/anime/anime-queries";
import type { Route } from "next";

export async function GenreLandingSection({ genre }: { genre: string | null }) {
  if (!genre || !isGenre(genre)) notFound();

  const result = await safeRead(() => getGenreLanding(genre));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;

  return <GenreLandingPage data={result.data} />;
}

export function GenreLandingPage({ data }: { data: GenreLanding }) {
  const animeHref = `/anime/trending?genre=${encodeURIComponent(data.genre)}` as Route<string>;
  const mangaHref = `/manga/trending?genre=${encodeURIComponent(data.genre)}` as Route<string>;

  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-10 sm:px-7 lg:px-10">
      <header className="border-b border-border-soft pb-6">
        <p className="font-mono text-[0.8125rem] uppercase tracking-[0.16em] text-signal">Genre</p>
        <h1 className="display mt-2 text-[clamp(2.8rem,7vw,5.4rem)]">{data.genre}</h1>
        <p className="mt-4 max-w-xl text-[0.95rem] leading-7 text-muted-foreground">
          The highest-rated {data.genre.toLowerCase()} anime and manga on AniList.
        </p>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 font-mono text-[0.75rem] uppercase tracking-[0.12em]">
          <Link
            href={animeHref}
            className="text-muted-foreground underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring"
          >
            Browse anime →
          </Link>
          <Link
            href={mangaHref}
            className="text-muted-foreground underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring"
          >
            Browse manga →
          </Link>
        </div>
      </header>

      <div className="mt-10 space-y-14">
        <section aria-label={`${data.genre} anime`}>
          <SectionHeader title="Anime" description={`${data.anime.length} picks`} />
          {data.anime.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {data.anime.map((media) => (
                <MediaCard key={media.id} media={media} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={SearchIcon}
              title="No anime found"
              description="Try the full browse filters."
            />
          )}
        </section>

        <section aria-label={`${data.genre} manga`}>
          <SectionHeader title="Manga" description={`${data.manga.length} picks`} />
          {data.manga.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {data.manga.map((media) => (
                <MediaCard key={media.id} media={media} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={SearchIcon}
              title="No manga found"
              description="Try the full browse filters."
            />
          )}
        </section>
      </div>
    </div>
  );
}

export function GenreLandingSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-10 sm:px-7 lg:px-10">
      <div className="shimmer h-3 w-16 rounded-[2px]" />
      <div className="shimmer mt-3 h-14 w-1/2 rounded-[2px]" />
      <div className="shimmer mt-4 h-4 w-full max-w-xl rounded-[2px]" />
      <div className="mt-10 space-y-14">
        <div>
          <div className="shimmer mb-6 h-8 w-32 rounded-[2px]" />
          <MediaGridSkeleton count={12} />
        </div>
        <div>
          <div className="shimmer mb-6 h-8 w-32 rounded-[2px]" />
          <MediaGridSkeleton count={12} />
        </div>
      </div>
    </div>
  );
}
