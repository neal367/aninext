import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ErrorBoundary } from "@/components/ui/error-boundary";
import { JsonLd } from "@/components/ui/json-ld";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getMangaPageBatch } from "@/features/anime/anime-queries";
import { mangaJsonLd } from "@/features/anime/lib/json-ld";
import { getPrimaryAuthors } from "@/features/anime/lib/manga";
import {
  getMediaCover,
  getMediaTitle,
  isSafeExternalUrl,
} from "@/features/anime/lib/media-helpers";
import { safeRead } from "@/features/anime/lib/safe-read";
import {
  mangaHref,
  mediaCastHref,
  mediaFranchiseHref,
  mediaReviewsHref,
  recommendationsHref,
} from "@/lib/routes";

import { GenreList, visibleGenres } from "../shared/genre-pills";
import { SectionHeader } from "../shared/section-header";
import { AnimeCharacters, AnimeCharactersSkeleton } from "./anime-characters";
import { AnimeRecommendations, AnimeRecommendationsSkeleton } from "./anime-recommendations";
import { AnimeRelations, AnimeRelationsSkeleton } from "./anime-relations";
import { AnimeReviews, AnimeReviewsSkeleton } from "./anime-reviews";
import { AnimeStaff, AnimeStaffSkeleton } from "./anime-staff";
import { AnimeStats, AnimeStatsSkeleton } from "./anime-stats";
import { AnimeTags, AnimeTagsSkeleton } from "./anime-tags";
import { DetailStickyBar } from "./detail-sticky-bar";
import { MangaAbout } from "./manga-about";
import { MediaLinks } from "./media-links";

import type { MangaPageBatch } from "@/features/anime/anime-queries";

export async function MangaDetailBot({ id }: { id: number | null }) {
  if (id === null) notFound();
  const result = await safeRead(() => getMangaPageBatch(id));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  if (!result.data.media) notFound();
  return <MangaDetail batch={result.data} />;
}

function MangaDetail({ batch }: { batch: MangaPageBatch }) {
  const { media, characters, recommendations, relations, staff, reviews } = batch;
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
  const authors = getPrimaryAuthors(staff);
  const hasAbout = Boolean(
    media.description ||
    authors.length > 0 ||
    media.chapters ||
    media.volumes ||
    media.countryOfOrigin ||
    media.source ||
    media.startDate ||
    media.endDate,
  );

  const anchorItems = [
    ...(hasAbout ? [{ id: "about", label: "About" }] : []),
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
      <JsonLd data={mangaJsonLd(media, authors)} />
      <DetailStickyBar
        title={getMediaTitle(media)}
        href={mangaHref(media.id, getMediaTitle(media))}
        coverUrl={getMediaCover(media, "medium")}
        score={media.averageScore}
        items={anchorItems}
      />

      {hasAbout && (
        <section aria-labelledby="about" className="scroll-mt-36 py-10 sm:py-12">
          <SectionHeader id="about" title="About" />
          <MangaAbout media={media} authors={authors} />
        </section>
      )}

      <div className="grid grid-cols-1 gap-14 pb-16 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16">
        <div className="min-w-0 space-y-12">
          <section aria-labelledby="characters" className="scroll-mt-36">
            <SectionHeader id="characters" title="Characters" />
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
          {hasStats && (
            <section aria-labelledby="stats" className="scroll-mt-36">
              <SectionHeader id="stats" title="Stats" />
              <AnimeStats media={media} kind="manga" />
            </section>
          )}

          <section aria-labelledby="related" className="scroll-mt-36">
            <SectionHeader
              id="related"
              title="Related"
              action={
                <Link
                  href={mediaFranchiseHref(media)}
                  transitionTypes={["nav-forward"]}
                  className="inline-flex min-h-9 items-center rounded-[2px] font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
                >
                  Read order
                </Link>
              }
            />
            <ErrorBoundary title="Related manga failed to load">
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
              <AnimeTags tags={media.tags ?? []} mediaType="MANGA" />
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

export function MangaDetailSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-7 lg:px-10">
      <section className="py-10 sm:py-12">
        <div className="mb-6">
          <div className="shimmer h-8 w-24 rounded-[2px]" />
        </div>
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px]">
          <div className="space-y-3">
            <div className="shimmer h-3.5 w-full rounded-[2px]" />
            <div className="shimmer h-3.5 w-11/12 rounded-[2px]" />
            <div className="shimmer h-3.5 w-4/5 rounded-[2px]" />
            <div className="shimmer h-3.5 w-2/3 rounded-[2px]" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <div className="shimmer h-2.5 w-16 rounded-[2px]" />
                <div className="shimmer h-4 w-20 rounded-[2px]" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-14 pb-16 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16">
        <div className="min-w-0 space-y-12">
          <section aria-label="Characters">
            <div className="mb-6">
              <div className="shimmer h-8 w-40 rounded-[2px]" />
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
          <section aria-label="Stats">
            <div className="mb-5">
              <div className="shimmer h-7 w-20 rounded-[2px]" />
            </div>
            <AnimeStatsSkeleton />
          </section>
          <section aria-label="Related manga">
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
