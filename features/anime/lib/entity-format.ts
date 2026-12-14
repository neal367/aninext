import type { FuzzyDate } from "../types/anime";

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
