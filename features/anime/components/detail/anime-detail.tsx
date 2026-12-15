import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ErrorBoundary } from "@/components/ui/error-boundary";
import { JsonLd } from "@/components/ui/json-ld";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getAnimePageBatch } from "@/features/anime/anime-queries";
import { animeJsonLd } from "@/features/anime/lib/json-ld";
import { getMediaCover, getMediaTitle } from "@/features/anime/lib/media-helpers";
import { getStreamingLinks, isSafeExternalUrl } from "@/features/anime/lib/media-helpers";
import { safeRead } from "@/features/anime/lib/safe-read";
import {
  animeHref,
  franchiseHref,
  mediaCastHref,
  mediaReviewsHref,
  recommendationsHref,
} from "@/lib/routes";

import { GenreList, visibleGenres } from "../shared/genre-pills";
import { SectionHeader } from "../shared/section-header";
import { AnimeAiringSchedule, AnimeAiringScheduleSkeleton } from "./anime-airing-schedule";
import { AnimeCharacters, AnimeCharactersSkeleton } from "./anime-characters";
import { AnimeRecommendations, AnimeRecommendationsSkeleton } from "./anime-recommendations";
import { AnimeRelations, AnimeRelationsSkeleton } from "./anime-relations";
import { AnimeReviews, AnimeReviewsSkeleton } from "./anime-reviews";
import { AnimeStaff, AnimeStaffSkeleton } from "./anime-staff";
import { AnimeStats, AnimeStatsSkeleton } from "./anime-stats";
import { AnimeStreamingEpisodes, AnimeStreamingEpisodesSkeleton } from "./anime-streaming-episodes";
import { AnimeTags, AnimeTagsSkeleton } from "./anime-tags";
import { AnimeTrailer, AnimeTrailerSkeleton } from "./anime-trailer";
import { DetailStickyBar } from "./detail-sticky-bar";
import { MediaLinks } from "./media-links";

/**
 * Resolves the shared detail batch once and hands its sections down. The hero
 * (`AnimeHeroSection`) reads the same cached entry, so the page still costs one
 * origin call; what this buys is a single `notFound()` decision and a single
 * degraded panel for both Suspense boundaries below.
 */
export async function AnimeDetailBot({ id }: { id: number | null }) {
  if (id === null) notFound();
  const result = await safeRead(() => getAnimePageBatch(id));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  if (!result.data.media) notFound();
  return <AnimeDetail batch={result.data} />;
}

function AnimeDetail({ batch }: { batch: Awaited<ReturnType<typeof getAnimePageBatch>> }) {
  const { media, characters, recommendations, airingSchedule, relations, staff, reviews } = batch;
  if (!media) notFound();

  const hasStats = Boolean(
    media.stats?.scoreDistribution.length ||
    media.stats?.statusDistribution.length ||
    media.stats?.airingProgression.length ||
    media.rankings?.length ||
    media.trends?.length ||
    media.popularity !== undefined ||
    media.favourites !== undefined,
  );
  const hasTags = (media.tags ?? []).some((tag) => !tag.isAdult);
  const hasLinks = (media.externalLinks ?? []).some((link) => isSafeExternalUrl(link.url));
  const hasGenres = visibleGenres(media.genres).length > 0;
  const hasAiring = airingSchedule.length > 0;

  const hasWatch = Boolean(
    (media.trailer?.id && media.trailer.site === "youtube") ||
    media.streamingEpisodes?.length ||
    getStreamingLinks(media.externalLinks).length > 0,
  );
  const anchorItems = [
    ...(hasWatch ? [{ id: "watch", label: "Watch" }] : []),
    { id: "characters", label: "Characters" },
    { id: "reviews", label: "Reviews" },
    { id: "more-like-this", label: "More like this" },
    ...(hasStats ? [{ id: "stats", label: "Stats" }] : []),
    { id: "related", label: "Related" },
    { id: "staff", label: "Staff" },
    ...(hasTags ? [{ id: "tags", label: "Tags" }] : []),
    ...(hasGenres ? [{ id: "genres", label: "Genres" }] : []),
    ...(hasLinks ? [{ id: "links", label: "Links" }] : []),
  ];

  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-7 lg:px-10">
      <JsonLd data={animeJsonLd(media)} />
      <DetailStickyBar
        title={getMediaTitle(media)}
        href={animeHref(media.id, getMediaTitle(media))}
        coverUrl={getMediaCover(media, "medium")}
        score={media.averageScore}
        items={anchorItems}
      />
      {hasWatch && (
        <section aria-labelledby="watch" className="scroll-mt-36 py-10 sm:py-12">
          <SectionHeader id="watch" title="Watch" />
          <div
            className={
              media.trailer?.id && media.trailer.site === "youtube"
                ? "grid gap-8 lg:grid-cols-[1.15fr_0.85fr]"
                : "max-w-4xl"
            }
          >
            {media.trailer?.id && media.trailer.site === "youtube" && (
              <AnimeTrailer trailer={media.trailer} title={getMediaTitle(media)} />
            )}
            <AnimeStreamingEpisodes media={media} />
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-14 pb-16 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16">
        <div className="min-w-0 space-y-12">
          <section aria-labelledby="characters" className="scroll-mt-36">
            <SectionHeader id="characters" title="Characters and voices" />
            <ErrorBoundary title="Characters failed to load">
              <Suspense fallback={<AnimeCharactersSkeleton />}>
                <AnimeCharacters edges={characters} castHref={mediaCastHref(media)} />
              </Suspense>
            </ErrorBoundary>
          </section>

          <section aria-labelledby="reviews" className="scroll-mt-36">
            <SectionHeader
              id="reviews"
              title="Reviews"
              action={
                <Link
                  href={mediaReviewsHref(media)}
                  transitionTypes={["nav-forward"]}
                  className="inline-flex min-h-9 items-center rounded-[2px] font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
                >
                  All reviews
                </Link>
              }
            />
            <ErrorBoundary title="Reviews failed to load">
              <Suspense fallback={<AnimeReviewsSkeleton />}>
                <AnimeReviews reviews={reviews} />
              </Suspense>
            </ErrorBoundary>
          </section>

          <section aria-labelledby="more-like-this" className="scroll-mt-36">
            <SectionHeader
              id="more-like-this"
              title="More like this"
              action={
                <Link
                  href={recommendationsHref(media.id)}
                  transitionTypes={["nav-forward"]}
                  className="inline-flex min-h-9 items-center rounded-[2px] font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
                >
                  All recommendations
                </Link>
              }
            />
            <ErrorBoundary title="Recommendations failed to load">
              <Suspense fallback={<AnimeRecommendationsSkeleton />}>
                <AnimeRecommendations nodes={recommendations} />
              </Suspense>
            </ErrorBoundary>
          </section>
        </div>

        <aside className="min-w-0 space-y-12 lg:border-l lg:border-border-soft lg:pl-8">
          {hasAiring && (
            <section aria-label="Airing schedule">
              <ErrorBoundary title="Schedule failed to load">
                <Suspense fallback={<AnimeAiringScheduleSkeleton />}>
                  <AnimeAiringSchedule nodes={airingSchedule} mediaId={media.id} />
                </Suspense>
              </ErrorBoundary>
            </section>
          )}

          {hasStats && (
            <section aria-labelledby="stats" className="scroll-mt-36">
              <SectionHeader id="stats" title="Stats" />
              <AnimeStats media={media} />
            </section>
          )}

          <section aria-labelledby="related" className="scroll-mt-36">
            <SectionHeader
              id="related"
              title="Related"
              action={
                <Link
                  href={franchiseHref(media.id)}
                  transitionTypes={["nav-forward"]}
                  className="inline-flex min-h-9 items-center rounded-[2px] font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
                >
                  Watch order
                </Link>
              }
            />
            <ErrorBoundary title="Related anime failed to load">
              <Suspense fallback={<AnimeRelationsSkeleton />}>
                <AnimeRelations edges={relations} />
              </Suspense>
            </ErrorBoundary>
          </section>

          <section aria-labelledby="staff" className="scroll-mt-36">
            <SectionHeader id="staff" title="Staff" />
            <ErrorBoundary title="Staff failed to load">
              <Suspense fallback={<AnimeStaffSkeleton />}>
                <AnimeStaff edges={staff} />
              </Suspense>
            </ErrorBoundary>
          </section>

          {hasTags && (
            <section aria-labelledby="tags" className="scroll-mt-36">
              <SectionHeader id="tags" title="Tags" />
              <AnimeTags tags={media.tags ?? []} />
            </section>
          )}

          {hasGenres && (
            <section aria-labelledby="genres" className="scroll-mt-36">
              <SectionHeader id="genres" title="Genres" />
              <GenreList genres={media.genres} />
            </section>
          )}

          {hasLinks && (
            <section aria-labelledby="links" className="scroll-mt-36">
              <SectionHeader id="links" title="Links" />
              <MediaLinks links={media.externalLinks} />
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

export function AnimeDetailSkeleton() {
  return (
    <div
      className="mx-auto w-full max-w-[1760px] px-4 sm:px-7 lg:px-10"
      data-testid="anime-detail-skeleton"
    >
      <section className="py-10 sm:py-12">
        <div className="mb-6">
          <div className="shimmer h-8 w-28 rounded-[2px]" />
        </div>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.15fr_0.85fr]">
          <AnimeTrailerSkeleton />
          <AnimeStreamingEpisodesSkeleton />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-14 pb-16 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16">
        <div className="min-w-0 space-y-12">
          <section aria-label="Characters">
            <div className="mb-6">
              <div className="shimmer h-8 w-64 rounded-[2px]" />
            </div>
            <AnimeCharactersSkeleton />
          </section>

          <section aria-label="Reviews">
            <div className="mb-6">
              <div className="shimmer h-8 w-32 rounded-[2px]" />
            </div>
            <AnimeReviewsSkeleton />
          </section>

          <section aria-label="More like this">
            <div className="mb-6">
              <div className="shimmer h-8 w-48 rounded-[2px]" />
            </div>
            <AnimeRecommendationsSkeleton />
          </section>
        </div>

        <aside className="min-w-0 space-y-12 lg:border-l lg:border-border-soft lg:pl-8">
          <section aria-label="Airing schedule">
            <AnimeAiringScheduleSkeleton />
          </section>
          <section aria-label="Stats">
            <div className="mb-5">
              <div className="shimmer h-7 w-20 rounded-[2px]" />
            </div>
            <AnimeStatsSkeleton />
          </section>
          <section aria-label="Related anime">
            <div className="mb-5">
              <div className="shimmer h-7 w-24 rounded-[2px]" />
            </div>
            <AnimeRelationsSkeleton />
          </section>
          <section aria-label="Staff">
            <div className="mb-5">
              <div className="shimmer h-7 w-20 rounded-[2px]" />
            </div>
            <AnimeStaffSkeleton />
          </section>
          <section aria-label="Tags">
            <div className="mb-5">
              <div className="shimmer h-7 w-16 rounded-[2px]" />
            </div>
            <AnimeTagsSkeleton />
          </section>
        </aside>
      </div>
    </div>
  );
}
