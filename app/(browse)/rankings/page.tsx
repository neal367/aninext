import { io } from "next/cache";
import { Suspense } from "react";

import {
  SeasonRankingsSkeleton,
  SeasonRankingsView,
} from "@/features/anime/components/browse/season-rankings";
import { isValidFilterYear } from "@/features/anime/lib/filter-core";
import { formatSeasonLabel, getCurrentSeason, parseSeason } from "@/features/anime/lib/season";
import { rankingsHref } from "@/lib/routes";

import type { Metadata } from "next";

function parseYear(value: string | string[] | undefined): number | undefined {
  if (typeof value !== "string" || !isValidFilterYear(value)) return undefined;
  return Number(value);
}

function resolveSeason(sp: Record<string, string | string[] | undefined>) {
  const current = getCurrentSeason();
  const season =
    parseSeason(typeof sp["season"] === "string" ? sp["season"] : undefined) ?? current.season;
  const year = parseYear(sp["year"]) ?? current.seasonYear;
  return { season, year };
}

function parseMediaType(value: string | string[] | undefined): "ANIME" | "MANGA" {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.trim().toLowerCase() === "manga" ? "MANGA" : "ANIME";
}

export async function generateMetadata({
  searchParams,
}: Pick<PageProps<"/rankings">, "searchParams">): Promise<Metadata> {
  const sp = await searchParams;
  const season = parseSeason(typeof sp["season"] === "string" ? sp["season"] : undefined);
  const year = parseYear(sp["year"]);
  const mediaType = parseMediaType(sp["type"]);
  const noun = mediaType === "MANGA" ? "manga" : "anime";

  if (!season || year === undefined) {
    return {
      title: `${noun === "anime" ? "Anime" : "Manga"} rankings`,
      description: `Top-rated and most popular ${noun} by season.`,
      alternates: { canonical: "/rankings" },
    };
  }

  const label = `${formatSeasonLabel(season)} ${year}`;
  return {
    title: `${label} ${noun} rankings`,
    description: `The highest-rated and most popular ${noun} of ${label}.`,
    alternates: { canonical: rankingsHref(season, year, mediaType) },
  };
}

export default function RankingsPage({ searchParams }: PageProps<"/rankings">) {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-10 sm:px-7 sm:pt-14 lg:px-10">
      <Suspense fallback={<SeasonRankingsSkeleton />}>
        {searchParams.then((sp) => (
          <RankingsResolver sp={sp} />
        ))}
      </Suspense>
    </div>
  );
}

async function RankingsResolver({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  // The default season comes from the clock; defer it to request time so the
  // route can still prerender its instant shell.
  await io();
  const { season, year } = resolveSeason(sp);
  return <SeasonRankingsView season={season} year={year} mediaType={parseMediaType(sp["type"])} />;
}
