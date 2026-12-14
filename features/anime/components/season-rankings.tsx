import { StarIcon } from "lucide-react";
import Link from "next/link";

import { SourceErrorPanel } from "@/components/ui/source-error";
import { getSeasonRankings, type SeasonRankings } from "@/features/anime/anime-queries";
import { safeRead } from "@/features/anime/lib/safe-read";
import { formatSeasonLabel, shiftSeason } from "@/features/anime/lib/season";
import { rankingsHref } from "@/lib/routes";

import { EmptyState } from "./empty-state";
import { MediaCard } from "./media-card";
import { MediaGridSkeleton } from "./media-grid";
import { SectionHeader } from "./section-header";

import type { MediaSeason } from "@/features/anime/types/anime";

export async function SeasonRankingsView({ season, year }: { season: MediaSeason; year: number }) {
  const result = await safeRead(() => getSeasonRankings(season, year));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;

  return <SeasonRankingsContent rankings={result.data} />;
}

export function SeasonRankingsContent({ rankings }: { rankings: SeasonRankings }) {
  const previous = shiftSeason(rankings.season, rankings.seasonYear, -1);
  const next = shiftSeason(rankings.season, rankings.seasonYear, 1);

  return (
    <>
      <header className="border-b border-border-soft pb-6">
        <p className="font-mono text-[0.8125rem] uppercase tracking-[0.16em] text-signal">
          Rankings
        </p>
        <h1 className="display mt-2 text-[clamp(2.8rem,7vw,5.4rem)]">
          {formatSeasonLabel(rankings.season)} {rankings.seasonYear}
        </h1>
        <p className="mt-4 max-w-xl text-[0.95rem] leading-7 text-muted-foreground">
          The highest-rated and most popular anime of the season.
        </p>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground">
          <Link
            href={rankingsHref(previous.season, previous.seasonYear)}
            className="underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
          >
            ← {formatSeasonLabel(previous.season)} {previous.seasonYear}
          </Link>
          <Link
            href={rankingsHref(next.season, next.seasonYear)}
            className="underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
          >
            {formatSeasonLabel(next.season)} {next.seasonYear} →
          </Link>
        </div>
      </header>

      <div className="mt-12 space-y-14">
        <section aria-label="Top rated">
          <SectionHeader title="Top rated" description="Highest average scores" />
          {rankings.rated.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {rankings.rated.map((media, index) => (
                <MediaCard key={media.id} media={media} rank={index + 1} />
              ))}
            </div>
          ) : (
            <EmptyState icon={StarIcon} title="No ranked titles" />
          )}
        </section>

        <section aria-label="Most popular">
          <SectionHeader title="Most popular" description="Most followed this season" />
          {rankings.popular.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {rankings.popular.map((media, index) => (
                <MediaCard key={media.id} media={media} rank={index + 1} />
              ))}
            </div>
          ) : (
            <EmptyState icon={StarIcon} title="No popular titles" />
          )}
        </section>

        <section aria-label="Next season">
          <SectionHeader
            title={`${formatSeasonLabel(rankings.nextSeason)} ${rankings.nextSeasonYear} preview`}
            description="Most anticipated next season"
          />
          {rankings.upcoming.length > 0 ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {rankings.upcoming.map((media) => (
                <MediaCard key={media.id} media={media} />
              ))}
            </div>
          ) : (
            <EmptyState icon={StarIcon} title="Nothing announced yet" />
          )}
        </section>
      </div>
    </>
  );
}

export function SeasonRankingsSkeleton() {
  return (
    <>
      <div className="border-b border-border-soft pb-6">
        <div className="shimmer h-4 w-20 rounded-[2px]" />
        <div className="shimmer mt-3 h-14 w-64 rounded-[2px]" />
        <div className="shimmer mt-4 h-4 w-96 max-w-full rounded-[2px]" />
      </div>
      <div className="mt-12 space-y-14">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index}>
            <div className="mb-6 border-b border-border-soft pb-4">
              <div className="shimmer h-8 w-40 rounded-[2px]" />
            </div>
            <MediaGridSkeleton count={10} />
          </div>
        ))}
      </div>
    </>
  );
}
