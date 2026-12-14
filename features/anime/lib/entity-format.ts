import type { FuzzyDate, HeightInfo } from "../types/anime";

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
