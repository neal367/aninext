import { io } from "next/cache";
import { Suspense } from "react";

import {
  SeasonRankingsSkeleton,
  SeasonRankingsView,
} from "@/features/anime/components/season-rankings";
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

export async function generateMetadata({
  searchParams,
}: Pick<PageProps<"/rankings">, "searchParams">): Promise<Metadata> {
  const sp = await searchParams;
  const season = parseSeason(typeof sp["season"] === "string" ? sp["season"] : undefined);
  const year = parseYear(sp["year"]);

  if (!season || year === undefined) {
    return {
      title: "Anime rankings",
      description: "Top-rated and most popular anime by season.",
      alternates: { canonical: "/rankings" },
    };
  }

  const label = `${formatSeasonLabel(season)} ${year}`;
  return {
    title: `${label} anime rankings`,
    description: `The highest-rated and most popular anime of ${label}.`,
    alternates: { canonical: rankingsHref(season, year) },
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
  return <SeasonRankingsView season={season} year={year} />;
}
