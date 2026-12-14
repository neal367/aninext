import { notFound } from "next/navigation";

import { SourceErrorPanel } from "@/components/ui/source-error";
import { getAnimePageBatch } from "@/features/anime/anime-queries";
import { safeRead } from "@/features/anime/lib/safe-read";

import { MediaHero } from "./media-hero";

import type { Media } from "@/features/anime/types/anime";

export async function AnimeHeroSection({ id }: { id: number | null }) {
  if (id === null) notFound();

  const result = await safeRead(() => getAnimePageBatch(id));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  if (!result.data.media) notFound();
  return <AnimeHero media={result.data.media} />;
}

export function AnimeHero({ media }: { media: Media }) {
  return <MediaHero media={media} kind="anime" />;
}

export function AnimeHeroSkeleton() {
  return (
    <section className="relative" data-testid="anime-hero-skeleton">
      <div className="relative h-[300px] overflow-hidden sm:h-[380px] lg:h-[440px]">
        <div className="absolute inset-0 shimmer" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
      </div>
      <div className="relative mx-auto -mt-24 w-full max-w-[1760px] px-4 pb-10 sm:-mt-32 sm:px-7 lg:-mt-36 lg:px-10">
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-[250px_minmax(0,1fr)] lg:items-end lg:gap-10">
          <div className="relative mx-auto w-40 shrink-0 sm:mx-0 sm:w-52 lg:w-[250px]">
            <div className="relative aspect-[2/3] overflow-hidden rounded-[3px] bg-surface-2">
              <div className="absolute inset-0 shimmer" />
            </div>
          </div>
          <div className="min-w-0 self-end space-y-4">
            <div className="shimmer h-12 w-4/5 rounded-[2px] sm:h-16" />
            <div className="shimmer h-3.5 w-2/5 rounded-[2px]" />
            <div className="shimmer h-16 w-full max-w-2xl rounded-[2px]" />
            <div className="shimmer h-4 w-40 rounded-[2px]" />
          </div>
        </div>
      </div>
    </section>
  );
}
