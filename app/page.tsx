import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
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
import { HomeSectionSkeleton } from "@/features/anime/components/home/home-sections";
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
                <Suspense fallback={<HeroCarouselSkeleton />}>
                  <HomeHero />
                </Suspense>
              </ErrorBoundary>
            }
          >
            <Suspense fallback={<HomeSectionSkeleton kind="row" />}>
              <HomeTrending />
            </Suspense>

            <Suspense fallback={<HomeSectionSkeleton kind="mosaic" />}>
              <HomeSeason />
            </Suspense>

            <Suspense fallback={<AiringHomeSectionSkeleton />}>
              <HomeTonight />
            </Suspense>

            <Suspense fallback={<BirthdaysRailSkeleton />}>
              <BirthdaysRail />
            </Suspense>

            <Suspense fallback={<HomeSectionSkeleton kind="list" />}>
              <HomeRanking />
            </Suspense>

            <Suspense fallback={<HomeSectionSkeleton kind="mosaic" />}>
              <HomeManga />
            </Suspense>

            <Suspense fallback={<HomeSectionSkeleton kind="wide" />}>
              <HomeUpcoming />
            </Suspense>

            <Suspense fallback={<HomeSectionSkeleton kind="list" />}>
              <HomeAllReviews />
            </Suspense>

            <Suspense fallback={<HomeSectionSkeleton kind="wide" />}>
              <HomeGenres />
            </Suspense>
          </HomeFeaturedShell>
        </PageTransition>
      </ErrorBoundary>
    </>
  );
}
