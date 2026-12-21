import { io } from "next/cache";
import { cookies } from "next/headers";

import { SourceErrorPanel } from "@/components/ui/source-error";
import { getHomeBucket, getHomeFeed, type HomeFeed } from "@/features/anime/anime-queries";
import {
  HOME_TONIGHT_LIMIT,
  parseAiringOffset,
  selectUpcomingSchedules,
} from "@/features/anime/lib/airing";
import { FILTER_ADULT_GENRES } from "@/features/anime/lib/filter-constants";
import { GENRES } from "@/features/anime/lib/genres";
import { safeRead } from "@/features/anime/lib/safe-read";
import { getCurrentSeason } from "@/features/anime/lib/season";
import { collectionHref } from "@/lib/routes";

import { AiringHomeSection } from "./airing-home-section";
import { HeroCarousel } from "./hero-carousel";
import { GenreIndex, RankingList, UpcomingRail } from "./home-lists";
import { HomeReviews } from "./home-reviews";
import { PosterRail, SeasonMosaic, TrendingIndex } from "./home-sections";

export function HomeFeaturedShell({
  hero,
  children,
}: {
  hero: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      {hero}
      <div className="mx-auto flex w-full max-w-[1760px] flex-col gap-12 px-4 py-12 sm:gap-16 sm:px-7 sm:py-14 lg:gap-20 lg:px-10 lg:py-16">
        {children}
      </div>
    </div>
  );
}

// Every section reads the same cached feed, so the homepage costs one upstream
// request per hourly bucket (see getHomeBucket) instead of six. Each section
// converts a degraded read into a typed panel rather than a thrown error.
async function readHomeFeed(
  title: string,
): Promise<{ error: React.ReactNode; feed: HomeFeed | null }> {
  await io();
  // Both values are request-time inputs to the cached feed; resolving them here
  // keeps the cached body free of clock reads and puts the season in its key.
  // Resolve the season in the visitor's zone, matching /anime/seasonal and the
  // popular collection's own request-time resolution.
  const cookieOffset = (await cookies()).get("tz_offset")?.value;
  const currentSeason = getCurrentSeason(parseAiringOffset(cookieOffset));
  const result = await safeRead(() => getHomeFeed(getHomeBucket(), currentSeason));
  if ("error" in result) {
    return { error: <SourceErrorPanel key={title} info={result.error} />, feed: null };
  }
  return { error: null, feed: result.data };
}

export async function HomeHero() {
  const { error, feed } = await readHomeFeed("Featured");
  if (error || !feed) return error;
  const items = feed.trending.slice(0, 5);
  return items.length > 0 ? <HeroCarousel items={items} /> : null;
}

export async function HomeTrending() {
  const { error, feed } = await readHomeFeed("Trending");
  if (error || !feed) return error;
  return <TrendingIndex items={feed.trending.slice(0, 12)} />;
}

export async function HomeSeason() {
  const { error, feed } = await readHomeFeed("This season");
  if (error || !feed) return error;
  return (
    <SeasonMosaic
      title="This season"
      href={collectionHref("popular")}
      items={feed.popular.slice(0, 10)}
    />
  );
}

export async function HomeTonight() {
  const { error, feed } = await readHomeFeed("Tonight");
  if (error || !feed) return error;
  const cookieOffset = (await cookies()).get("tz_offset")?.value;
  const initialNow = Math.floor(Date.now() / 1000);
  const schedules = selectUpcomingSchedules(feed.airingSchedules, initialNow, HOME_TONIGHT_LIMIT);
  if (schedules.length === 0) return null;
  return (
    <AiringHomeSection
      schedules={schedules}
      initialNow={initialNow}
      offsetMinutes={parseAiringOffset(cookieOffset)}
    />
  );
}

export async function HomeRanking() {
  const { error, feed } = await readHomeFeed("Ranking");
  if (error || !feed) return error;
  return <RankingList title="Top 100" href={collectionHref("top100")} items={feed.top100} />;
}

export async function HomeManga() {
  const { error, feed } = await readHomeFeed("Manga");
  if (error || !feed) return error;
  return (
    <PosterRail
      title="Trending manga"
      href={collectionHref("trending", "MANGA")}
      items={feed.mangaTrending.slice(0, 10)}
      id="manga"
      index="05"
      actionLabel="All manga"
    />
  );
}

export async function HomeAllReviews() {
  const { error, feed } = await readHomeFeed("Reviews");
  if (error || !feed) return error;
  return <HomeReviews reviews={feed.reviews} />;
}

export async function HomeUpcoming() {
  const { error, feed } = await readHomeFeed("Coming soon");
  if (error || !feed) return error;
  return (
    <UpcomingRail
      title="Coming soon"
      href={collectionHref("upcoming")}
      items={feed.upcoming.slice(0, 8)}
    />
  );
}

export async function HomeGenres() {
  await io();
  const genres = GENRES.filter(
    (genre) => !FILTER_ADULT_GENRES.some((adultGenre) => adultGenre === genre),
  );
  return <GenreIndex genres={genres} />;
}
