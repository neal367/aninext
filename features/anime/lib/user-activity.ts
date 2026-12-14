import { addDays, calendarDayFromEpoch } from "@/lib/date";

import type { UserActivityPoint } from "../types/anime";

export interface ActivityCell {
  day: string;
  amount: number;
  level: number;
}

/**
 * Arrange sparse AniList activity points into a trailing-weeks grid
 * (columns are consecutive 7-day blocks ending at the last active day).
 * Anchoring on the last point — not the clock — keeps the result stable
 * inside cached renders.
 */
export function buildActivityGrid(
  history: readonly UserActivityPoint[],
  weeks = 26,
): ActivityCell[][] {
  if (history.length === 0 || weeks < 1) return [];

  const byDay = new Map<string, UserActivityPoint>();
  let endDay = "";
  for (const point of history) {
    const day = calendarDayFromEpoch(point.date, 0);
    byDay.set(day, point);
    if (day > endDay) endDay = day;
  }

  const totalDays = weeks * 7;
  const startDay = addDays(endDay, -(totalDays - 1));
  const columns: ActivityCell[][] = [];
  for (let w = 0; w < weeks; w++) {
    const column: ActivityCell[] = [];
    for (let d = 0; d < 7; d++) {
      const day = addDays(startDay, w * 7 + d);
      const point = byDay.get(day);
      column.push({ day, amount: point?.amount ?? 0, level: point?.level ?? 0 });
    }
    columns.push(column);
  }
  return columns;
}
