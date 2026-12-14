import { StarIcon } from "lucide-react";
import Link from "next/link";

import { Crossfade } from "@/components/ui/crossfade";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getSeasonRankings, type SeasonRankings } from "@/features/anime/anime-queries";
import { safeRead } from "@/features/anime/lib/safe-read";
import { formatSeasonLabel, shiftSeason } from "@/features/anime/lib/season";
import { rankingsHref } from "@/lib/routes";

import { EmptyState } from "../shared/empty-state";
import { MediaCard } from "../shared/media-card";
import { MediaGridSkeleton } from "../shared/media-grid";
import { SectionHeader } from "../shared/section-header";

import type { MediaSeason, MediaType } from "@/features/anime/types/anime";

export async function SeasonRankingsView({
  season,
  year,
  mediaType = "ANIME",
}: {
  season: MediaSeason;
  year: number;
  mediaType?: MediaType | undefined;
}) {
  const result = await safeRead(() => getSeasonRankings(season, year, mediaType));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;

  return <SeasonRankingsContent rankings={result.data} mediaType={mediaType} />;
}

export function SeasonRankingsContent({
  rankings,
  mediaType = "ANIME",
}: {
  rankings: SeasonRankings;
  mediaType?: MediaType | undefined;
}) {
  const noun = mediaType === "MANGA" ? "manga" : "anime";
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
          The highest-rated and most popular {noun} of the season.
        </p>
        <div
          role="group"
          aria-label="Ranking type"
          className="mt-5 inline-flex rounded-[2px] border border-border-soft p-0.5"
        >
          {(["ANIME", "MANGA"] as const).map((type) => (
            <Link
              key={type}
              href={rankingsHref(rankings.season, rankings.seasonYear, type)}
              {...(mediaType === type ? { "aria-current": "page" as const } : {})}
              className={
                mediaType === type
                  ? "inline-flex min-h-8 items-center rounded-[2px] bg-signal px-3 font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-white transition-colors focus-ring"
                  : "inline-flex min-h-8 items-center rounded-[2px] px-3 font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground focus-ring"
              }
            >
              {type === "ANIME" ? "Anime" : "Manga"}
            </Link>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground">
          <Link
            href={rankingsHref(previous.season, previous.seasonYear, mediaType)}
            transitionTypes={["nav-back"]}
            className="underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
          >
            ← {formatSeasonLabel(previous.season)} {previous.seasonYear}
          </Link>
          <Link
            href={rankingsHref(next.season, next.seasonYear, mediaType)}
            transitionTypes={["nav-forward"]}
            className="underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
          >
            {formatSeasonLabel(next.season)} {next.seasonYear} →
          </Link>
        </div>
      </header>

      <Crossfade key={`${mediaType}-${rankings.season}-${rankings.seasonYear}`}>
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
      </Crossfade>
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
