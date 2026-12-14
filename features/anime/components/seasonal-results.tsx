import { io } from "next/cache";
import { redirect } from "next/navigation";

import { FILTER_SEASONS } from "@/features/anime/lib/filter-constants";
import { getCurrentSeason } from "@/features/anime/lib/season";

import { BrowsePageResults } from "./browse-page-shell";
import { SeasonalDefault } from "./seasonal-default";

import type { AnimeFilters } from "@/features/anime/types/anime";

/** Only the nineteen real seasons reach AniList; anything else is dropped. */
function parseSeason(value?: string): string | undefined {
  return FILTER_SEASONS.some(({ value: season }) => season === value) ? value : undefined;
}

function parseSeasonYear(value?: string): string | undefined {
  return value !== undefined && /^\d{4}$/.test(value) ? value : undefined;
}

export async function SeasonalResults({
  season: rawSeason,
  year: rawYear,
  filters,
  offsetMinutes,
}: {
  season?: string | undefined;
  year?: string | undefined;
  filters: AnimeFilters;
  offsetMinutes?: number | undefined;
}) {
  await io();
  const season = parseSeason(rawSeason);
  const year = parseSeasonYear(rawYear);
  const current = getCurrentSeason(offsetMinutes);

  if (!season || !year) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (Array.isArray(value)) value.forEach((item) => params.append(key, item));
      else if (value !== undefined) params.set(key, String(value));
    }
    params.set("season", season ?? current.season);
    params.set("year", year ?? String(current.seasonYear));
    redirect(`/anime/seasonal?${params.toString()}`);
  }

  return (
    <>
      <SeasonalDefault
        season={season}
        year={year}
        serverSeason={current.season}
        serverYear={current.seasonYear}
        offsetMinutes={offsetMinutes}
      />
      <BrowsePageResults collection="seasonal" filters={filters} />
    </>
  );
}
