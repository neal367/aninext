import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { parseAiringOffset } from "@/features/anime/lib/airing";
import { filterParamValue, isValidFilterYear } from "@/features/anime/lib/filter-core";
import { getCurrentSeason, parseSeason } from "@/features/anime/lib/season";
import { collectionHref } from "@/lib/routes";

import { BrowsePageResults } from "./browse-page-shell";
import { SeasonalDefault } from "./seasonal-default";

import type { AnimeFilters } from "@/features/anime/types/anime";

function parseSeasonYear(value?: string): string | undefined {
  return value !== undefined && isValidFilterYear(value) ? value : undefined;
}

/**
 * Server half for the seasonal collection: reads the visitor's timezone cookie
 * inside the page-owned Suspense boundary before rendering the default season.
 */
export async function SeasonalCollectionSection({
  season,
  year,
  filters,
}: {
  season?: string | undefined;
  year?: string | undefined;
  filters: AnimeFilters;
}) {
  const cookieStore = await cookies();
  const cookieOffset = cookieStore.get("tz_offset")?.value;
  return (
    <SeasonalResults
      season={season}
      year={year}
      filters={filters}
      offsetMinutes={cookieOffset ? parseAiringOffset(cookieOffset) : undefined}
    />
  );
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
      // Domain fields use plural/Id names; URL params stay short.
      const paramKey =
        key === "sources"
          ? "source"
          : key === "studioId"
            ? "studio"
            : key === "characterId"
              ? "character"
              : key;
      if (Array.isArray(value)) {
        value.forEach((item) => params.append(paramKey, filterParamValue(paramKey, item)));
      } else if (value !== undefined) {
        params.set(paramKey, filterParamValue(paramKey, String(value)));
      }
    }
    params.set("season", (season ?? current.season).toLowerCase());
    params.set("year", year ?? String(current.seasonYear));
    redirect(`${collectionHref("seasonal")}?${params.toString()}`);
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
