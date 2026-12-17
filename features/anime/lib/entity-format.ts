import { formatSeasonLabel } from "./season";

import type { FuzzyDate, HeightInfo, MediaSeason } from "../types/anime";

const compactNumber = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** Render AniList's partial dates without inventing a day or year. */
export function formatFuzzyDate(date: FuzzyDate | undefined): string | undefined {
  if (!date) return undefined;
  const month =
    date.month !== undefined && date.month >= 1 && date.month <= 12
      ? MONTHS[date.month - 1]
      : undefined;

  if (month && date.day !== undefined) {
    return `${month} ${date.day}${date.year ? `, ${date.year}` : ""}`;
  }
  if (month) return date.year ? `${month} ${date.year}` : month;
  return date.year ? String(date.year) : undefined;
}

export interface MediaReleaseInput {
  status?: string | undefined;
  startDate?: FuzzyDate | undefined;
  endDate?: FuzzyDate | undefined;
  season?: MediaSeason | undefined;
  seasonYear?: number | undefined;
}

/**
 * Human-readable release/publication status for detail metadata.
 *
 * Upcoming titles often carry an endDate without a startDate; prefixing that
 * date with "Ended" (the old hero behaviour) contradicted "Not yet released".
 * Upcoming entries now read as expectations, running entries stay open-ended,
 * and finished entries use the start/end span when both are known.
 */
export function formatMediaRelease(media: MediaReleaseInput): string | undefined {
  const start = formatFuzzyDate(media.startDate);
  const end = formatFuzzyDate(media.endDate);

  if (media.status === "NOT_YET_RELEASED") {
    const season =
      media.season && media.seasonYear
        ? `${formatSeasonLabel(media.season)} ${media.seasonYear}`
        : undefined;
    const expected =
      (media.startDate?.month !== undefined ? start : undefined) ??
      season ??
      start ??
      end ??
      (media.seasonYear ? String(media.seasonYear) : undefined);
    return expected ? `Expected ${expected}` : "TBA";
  }

  if (start && end) return start === end ? start : `${start} – ${end}`;
  if (start) return media.status === "RELEASING" ? `${start} – present` : start;
  return end;
}

function formatUnitCount(
  count: number | undefined,
  singular: string,
  plural: string,
): string | undefined {
  if (!count) return undefined;
  return `${count} ${count === 1 ? singular : plural}`;
}

export function formatEpisodeCount(count: number | undefined): string | undefined {
  return formatUnitCount(count, "episode", "episodes");
}

export function formatChapterCount(count: number | undefined): string | undefined {
  return formatUnitCount(count, "chapter", "chapters");
}

export function formatVolumeCount(count: number | undefined): string | undefined {
  return formatUnitCount(count, "volume", "volumes");
}

export function formatRuntime(minutes: number | undefined): string | undefined {
  if (!minutes || minutes <= 0) return undefined;
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return remainder === 0 ? `${hours}h` : `${hours}h ${remainder}m`;
}

/** `[start, end?]` as a readable activity span. */
export function formatYearsActive(years: number[] | undefined): string | undefined {
  const start = years?.[0];
  if (start === undefined) return undefined;
  const end = years?.[1];
  return end === undefined ? `${start}–present` : `${start}–${end}`;
}

export function formatCount(value: number | undefined): string | undefined {
  return value === undefined ? undefined : compactNumber.format(value);
}

/** AniList heights arrive as one stated value or a min–max range, in cm. */
export function formatHeight(height: HeightInfo | undefined): string | undefined {
  if (!height) return undefined;
  const cm = (value: HeightInfo["initial"]): string | undefined =>
    value?.metric !== undefined ? `${Math.round(value.metric)} cm` : (value?.imperial ?? undefined);
  if (height.initial) return cm(height.initial);
  const min = cm(height.min);
  const max = cm(height.max);
  if (min && max) return min === max ? min : `${min}–${max}`;
  return min ?? max;
}
