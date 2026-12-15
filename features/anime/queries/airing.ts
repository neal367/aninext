import "server-only";
import { cacheTag, cacheLife } from "next/cache";

import { anilistFetch } from "@/lib/anilist";
import {
  addDays,
  calendarDayFromEpoch,
  calendarDayFromEpochLocal,
  calendarDayToUtc,
  normalizeOffset,
} from "@/lib/date";

import { ANIME_CACHE } from "../anime-cache";
import { getAiringDayBounds } from "../lib/airing";
import { compact } from "../lib/anime-nodes";
import {
  parseAniList,
  airingDayBatchResponseSchema,
  airingDayResponseSchema,
} from "../lib/anime-schemas";
import { AIRING_MEDIA_FIELDS } from "./shared";

import type { AiringScheduleNode } from "../types/anime";

const AIRING_DAY_PAGE_FIELDS = `
  pageInfo {
    hasNextPage
    total
  }
  airingSchedules(airingAt_greater: $start, airingAt_lesser: $end, sort: [TIME]) {
    episode
    airingAt
    media {
      ${AIRING_MEDIA_FIELDS}
      externalLinks { url site type icon color }
    }
  }
`;

const AIRING_DAY_QUERY = `
  query AiringDay($start: Int, $end: Int, $page: Int) {
    Page(page: $page, perPage: 50) {
      ${AIRING_DAY_PAGE_FIELDS}
    }
  }
`;

// Three page aliases per request. A typical week fits in 2–3 pages, so the
// shared schedule costs one origin call instead of three paced ones.
const AIRING_DAY_BATCH_QUERY = `
  query AiringDayBatch($start: Int, $end: Int, $p0: Int, $p1: Int, $p2: Int) {
    p0: Page(page: $p0, perPage: 50) {
      ${AIRING_DAY_PAGE_FIELDS}
    }
    p1: Page(page: $p1, perPage: 50) {
      ${AIRING_DAY_PAGE_FIELDS}
    }
    p2: Page(page: $p2, perPage: 50) {
      ${AIRING_DAY_PAGE_FIELDS}
    }
  }
`;

// NOTE: AniList's `pageInfo.total` for airingSchedules is unreliable (returns a
// capped 5000 for single-day windows), so day counts are derived by fetching a
// week's schedules once and bucketing by day in getAiringWeek.

// 10 pages = 500 schedules/week. Measured weeks are well under that (a sample
// week was 109), while the old 6-page (300) cap was the first thing a busy
// season could hit. If even 500 is exceeded, getAiringWeek re-fetches the
// selected day on its own so the visible timeline is complete.
const MAX_AIRING_PAGES = 10;

const AIRING_BATCH_PAGES = 3;

const MAX_AIRING_DAY_PAGES = 6;

interface AiringPageData {
  items: AiringScheduleNode[];
  hasNextPage: boolean;
}

async function fetchAiringPage(start: number, end: number, page: number): Promise<AiringPageData> {
  const data = await anilistFetch<unknown>(AIRING_DAY_QUERY, { start, end, page });
  const parsed = parseAniList(airingDayResponseSchema, data);
  return {
    items: compact(parsed.Page.airingSchedules),
    hasNextPage: parsed.Page.pageInfo.hasNextPage,
  };
}

async function fetchAiringBatch(
  start: number,
  end: number,
  startPage: number,
): Promise<AiringPageData> {
  const data = await anilistFetch<unknown>(AIRING_DAY_BATCH_QUERY, {
    start,
    end,
    p0: startPage,
    p1: startPage + 1,
    p2: startPage + 2,
  });
  const parsed = parseAniList(airingDayBatchResponseSchema, data);
  const items: AiringScheduleNode[] = [];
  for (const page of [parsed.p0, parsed.p1, parsed.p2]) {
    items.push(...compact(page.airingSchedules));
    if (!page.pageInfo.hasNextPage) return { items, hasNextPage: false };
  }
  return { items, hasNextPage: true };
}

interface AiringWeekItems {
  items: AiringScheduleNode[];
  truncated: boolean;
}

/** All schedules across [start, end) — used to derive accurate per-day counts. */
export async function getAiringWeekItems(start: number, end: number): Promise<AiringWeekItems> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.airingWeekItems(start));
  cacheLife("airing");

  const allSchedules: AiringScheduleNode[] = [];

  // Three-page batches cover the common week in one origin call. If the batch
  // limit is not a multiple of three, the leftover page falls back to the
  // single-page query.
  let page = 1;
  let hasNextPage = true;

  while (hasNextPage && page <= MAX_AIRING_PAGES) {
    if (MAX_AIRING_PAGES - page + 1 >= AIRING_BATCH_PAGES) {
      const result = await fetchAiringBatch(start, end, page);
      allSchedules.push(...result.items);
      hasNextPage = result.hasNextPage;
      page += AIRING_BATCH_PAGES;
    } else {
      const result = await fetchAiringPage(start, end, page);
      allSchedules.push(...result.items);
      hasNextPage = result.hasNextPage;
      page += 1;
    }
  }

  // The cap is a deliberate origin-budget tradeoff, but a silently truncated
  // week undercounts every day rail. Leave a trace when it actually bites.
  if (hasNextPage) {
    console.warn(
      `[airing] week ${start}..${end} hit MAX_AIRING_PAGES (${MAX_AIRING_PAGES}); day counts are truncated`,
    );
  }

  return { items: allSchedules, truncated: hasNextPage };
}

/**
 * Complete selected-day fetch used only when the week response was capped.
 * This keeps the visible timeline correct even if the week counts are short.
 */
export async function getAiringDayItems(start: number, end: number): Promise<AiringScheduleNode[]> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.airingDayItems(start));
  cacheLife("airing");

  const items: AiringScheduleNode[] = [];
  let page = 1;
  let hasNextPage = true;

  while (hasNextPage && page <= MAX_AIRING_DAY_PAGES) {
    const data = await fetchAiringPage(start, end, page);
    items.push(...data.items);
    hasNextPage = data.hasNextPage;
    page += 1;
  }

  if (hasNextPage) {
    console.warn(
      `[airing] day ${start}..${end} hit MAX_AIRING_DAY_PAGES (${MAX_AIRING_DAY_PAGES}); timeline is truncated`,
    );
  }

  return items;
}

/**
 * The seven-day rail shown above the schedule, plus every schedule in that
 * window bucketed per local day. The window is anchored at the visitor's today
 * (so TODAY stays in reach) unless the selected day is more than a week out —
 * or in the past — in which case the selection anchors it. Because the window
 * always contains the selected day, day switches can slice this data
 * client-side instead of re-fetching.
 */
export async function getAiringWeek(
  day: string,
  offsetMinutes: number | undefined,
  // The visitor's "today", resolved by the caller. It must stay required: a
  // `'use cache'` body may not read the clock, and a default parameter would
  // read it at call time anyway (and feed the cache key), so a cached week
  // could keep anchoring on the day it was first computed.
  today: string,
): Promise<{
  days: { day: string; count: number }[];
  schedules: Record<string, AiringScheduleNode[]>;
}> {
  "use cache: remote";
  // The *derived* slice is cached, not just the raw week it is built from: the
  // day bucketing and the per-day counts depend on the visitor offset, so
  // recomputing them per request was this file's one read outside the contract.
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.airingWeek(day, offsetMinutes ?? -1));
  cacheLife("airing");

  const safeOffset = normalizeOffset(offsetMinutes);
  // ISO dates compare lexicographically = chronologically.
  const anchor = day >= today && day <= addDays(today, 6) ? today : day;
  const days = Array.from({ length: 7 }, (_, i) => addDays(anchor, i));

  // Fetch one canonical UTC window rather than a local-midnight window. A
  // local-day window shifts by the visitor offset, which made every timezone
  // create its own copy of the same week (and its own origin request). A
  // UTC day with one day of padding covers the full local week for every
  // offset (±14h), so all visitors share the cached week.
  const windowStartDate = calendarDayToUtc(addDays(anchor, -1));
  if (!windowStartDate) {
    return { days: days.map((d) => ({ day: d, count: 0 })), schedules: {} };
  }
  const windowStart = Math.floor(windowStartDate.getTime() / 1000);
  const { items: weekItems, truncated } = await getAiringWeekItems(
    windowStart,
    windowStart + 86400 * 9,
  );

  const counts = new Array<number>(7).fill(0);
  const schedules: Record<string, AiringScheduleNode[]> = {};
  for (const s of weekItems) {
    // Match the zone the window was fetched in: a visitor offset when known,
    // otherwise the runtime's zone (see calendarDayFromEpochLocal).
    const dayStr =
      safeOffset === undefined
        ? calendarDayFromEpochLocal(s.airingAt)
        : calendarDayFromEpoch(s.airingAt, safeOffset);
    const idx = days.indexOf(dayStr);
    if (idx >= 0) counts[idx] = (counts[idx] ?? 0) + 1;
    (schedules[dayStr] ??= []).push(s);
  }

  if (truncated) {
    // The week cap only affects the counts; the selected day is the part the
    // reader actually sees, so fetch it separately rather than render a
    // silently incomplete timeline.
    const selectedBounds = getAiringDayBounds(day, safeOffset);
    if (selectedBounds) {
      const selectedIndex = days.indexOf(day);
      const daySchedules = await getAiringDayItems(selectedBounds.start, selectedBounds.end);
      if (selectedIndex >= 0) counts[selectedIndex] = daySchedules.length;
      schedules[day] = daySchedules;
    }
  }

  for (const d of days) schedules[d] ??= [];

  return {
    days: days.map((d, i) => ({ day: d, count: counts[i] ?? 0 })),
    schedules,
  };
}
