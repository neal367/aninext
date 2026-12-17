import { RevealSuspense, PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary, InlineErrorBoundary } from "@/components/ui/error-boundary";
import { JsonLd } from "@/components/ui/json-ld";
import {
  BirthdaysRail,
  BirthdaysRailSkeleton,
} from "@/features/anime/components/community/birthdays-rail";
import { AiringHomeSectionSkeleton } from "@/features/anime/components/home/airing-home-section";
import { HeroCarouselSkeleton } from "@/features/anime/components/home/hero-carousel";
import {
  HomeAllReviews,
  HomeFeaturedShell,
  HomeGenres,
  HomeHero,
  HomeManga,
  HomeRanking,
  HomeSeason,
  HomeTonight,
  HomeTrending,
  HomeUpcoming,
} from "@/features/anime/components/home/home-featured";
import { HomeSectionSkeleton } from "@/features/anime/components/home/home-lists";
import { websiteJsonLd } from "@/features/anime/lib/json-ld";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Discover anime",
  description: "What to watch next. A quiet index of anime and manga worth your evening.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "AniNext",
    description: "What to watch next. A quiet index of anime and manga worth your evening.",
    type: "website",
  },
};

export default function HomePage() {
  return (
    <>
      <JsonLd data={websiteJsonLd()} />
      <ErrorBoundary title="Home failed to load">
        <PageTransition>
          <HomeFeaturedShell
            hero={
              <ErrorBoundary title="Featured title failed to load">
                <RevealSuspense fallback={<HeroCarouselSkeleton />}>
                  <HomeHero />
                </RevealSuspense>
              </ErrorBoundary>
            }
          >
            <HomeRow label="Trending" fallback={<HomeSectionSkeleton kind="row" />}>
              <HomeTrending />
            </HomeRow>

            <HomeRow label="This season" fallback={<HomeSectionSkeleton kind="mosaic" />}>
              <HomeSeason />
            </HomeRow>

            <HomeRow label="Tonight" fallback={<AiringHomeSectionSkeleton />}>
              <HomeTonight />
            </HomeRow>

            <HomeRow label="Birthdays" fallback={<BirthdaysRailSkeleton />}>
              <BirthdaysRail />
            </HomeRow>

            <HomeRow label="Top 100" fallback={<HomeSectionSkeleton kind="list" />}>
              <HomeRanking />
            </HomeRow>

            <HomeRow label="Trending manga" fallback={<HomeSectionSkeleton kind="posters" />}>
              <HomeManga />
            </HomeRow>

            <HomeRow label="Coming soon" fallback={<HomeSectionSkeleton kind="wide" />}>
              <HomeUpcoming />
            </HomeRow>

            <HomeRow label="Community reviews" fallback={<HomeSectionSkeleton kind="reviews" />}>
              <HomeAllReviews />
            </HomeRow>

            <HomeRow label="Genres" fallback={<HomeSectionSkeleton kind="genres" />}>
              <HomeGenres />
            </HomeRow>
          </HomeFeaturedShell>
        </PageTransition>
      </ErrorBoundary>
    </>
  );
}

/**
 * One homepage row: its own skeleton handoff and a compact retry line, so an
 * upstream stall in one section never replaces the whole page.
 */
function HomeRow({
  label,
  fallback,
  children,
}: {
  label: string;
  fallback: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <InlineErrorBoundary title={`${label} unavailable`}>
      <RevealSuspense fallback={fallback}>{children}</RevealSuspense>
    </InlineErrorBoundary>
  );
}
