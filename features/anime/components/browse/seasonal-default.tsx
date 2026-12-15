"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { getCurrentSeason } from "@/features/anime/lib/season";
import { collectionHref } from "@/lib/routes";

/**
 * The season the URL names is the one the *server* resolved. A visitor on the
 * far side of a quarter boundary resolves a different one, so their request is
 * rewritten once to their own season.
 *
 * `offsetMinutes` is the visitor's `tz_offset` cookie. Passing it means both
 * sides compute the season from the same calendar instead of comparing UTC
 * against the browser's zone — which disagreed for a day either side of every
 * quarter, and rewrote the URL for visitors who were already looking at the
 * correct season.
 */
export function SeasonalDefault({
  season,
  year,
  serverSeason,
  serverYear,
  offsetMinutes,
}: {
  season: string;
  year: string;
  serverSeason: string;
  serverYear: number;
  offsetMinutes?: number | undefined;
}) {
  const router = useRouter();
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    // Only the visitor whose URL *is* the server's season gets a vote: anyone
    // who named another season explicitly asked for it.
    if (season !== serverSeason || year !== String(serverYear)) return;
    const local = getCurrentSeason(offsetMinutes);
    if (local.season !== serverSeason || local.seasonYear !== serverYear) {
      done.current = true;
      const params = new URLSearchParams(window.location.search);
      params.set("season", local.season.toLowerCase());
      params.set("year", String(local.seasonYear));
      router.replace(`${collectionHref("seasonal")}?${params.toString()}`, { scroll: false });
    }
  }, [season, year, serverSeason, serverYear, offsetMinutes, router]);

  return null;
}
