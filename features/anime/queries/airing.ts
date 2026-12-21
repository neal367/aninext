import "server-only";
import { cacheTag, cacheLife } from "next/cache";

import {
  addDays,
  calendarDayFromEpoch,
  calendarDayFromEpochLocal,
  calendarDayToUtc,
  normalizeOffset,
} from "@/lib/date";
import { sourceErrorInfo, type SourceErrorInfo } from "@/lib/source-error";

import { ANIME_CACHE } from "../anime-cache";
import { getAiringDayBounds, isAdultAiringGenres } from "../lib/airing";
import { compact } from "../lib/anime-nodes";
import {
  airingCalendarBatchResponseSchema,
  airingCalendarPageResponseSchema,
  airingDayBatchResponseSchema,
  airingDayPairBatchResponseSchema,
  airingDayResponseSchema,
  airingWeekCountsBatchResponseSchema,
  airingWeekCountsPageResponseSchema,
} from "../lib/anime-schemas";
import { AIRING_MEDIA_FIELDS, readAniList } from "./shared";

import type { AiringCalendarItem, AiringScheduleNode } from "../types/anime";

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

// Busy days exceed one 50-row page. The first page stays a single request
// (most days fit), then remaining pages batch three at a time just like the
// week queries so a 3-page day costs one round trip instead of three.
const AIRING_DAY_BATCH_QUERY = `
  query AiringDayBatch($start: Int, $end: Int, $p0: Int, $p1: Int, $p2: Int) {
    p0: Page(page: $p0, perPage: 50) { ${AIRING_DAY_PAGE_FIELDS} }
    p1: Page(page: $p1, perPage: 50) { ${AIRING_DAY_PAGE_FIELDS} }
    p2: Page(page: $p2, perPage: 50) { ${AIRING_DAY_PAGE_FIELDS} }
  }
`;

// Tail variant for the final two pages of the day cap: a three-page batch
// would waste an alias when only pages 5 and 6 remain.
const AIRING_DAY_PAIR_BATCH_QUERY = `
  query AiringDayPairBatch($start: Int, $end: Int, $p0: Int, $p1: Int) {
    p0: Page(page: $p0, perPage: 50) { ${AIRING_DAY_PAGE_FIELDS} }
    p1: Page(page: $p1, perPage: 50) { ${AIRING_DAY_PAGE_FIELDS} }
  }
`;

// The week rail only needs one timestamp per schedule. Pulling a 9-day week of
// full media payloads into one request made AniList take 20-30 s and time out;
// a timestamps-only week read takes about a second. The selected day is fetched
// separately with the full row (media + streaming links) it renders.
const AIRING_COUNT_FIELDS = `
  pageInfo { hasNextPage }
  airingSchedules(airingAt_greater: $start, airingAt_lesser: $end, sort: [TIME]) {
    airingAt
    media { genres }
  }
`;

const AIRING_WEEK_COUNTS_QUERY = `
  query AiringWeekCounts($start: Int, $end: Int, $p0: Int, $p1: Int, $p2: Int) {
    p0: Page(page: $p0, perPage: 50) { ${AIRING_COUNT_FIELDS} }
    p1: Page(page: $p1, perPage: 50) { ${AIRING_COUNT_FIELDS} }
    p2: Page(page: $p2, perPage: 50) { ${AIRING_COUNT_FIELDS} }
  }
`;

const AIRING_WEEK_COUNTS_PAGE_QUERY = `
  query AiringWeekCountsPage($start: Int, $end: Int, $page: Int) {
    Page(page: $page, perPage: 50) { ${AIRING_COUNT_FIELDS} }
  }
`;

// The iCalendar feed only needs the episode, time, id and title.
const AIRING_CALENDAR_FIELDS = `
  pageInfo { hasNextPage }
  airingSchedules(airingAt_greater: $start, airingAt_lesser: $end, sort: [TIME]) {
    episode
    airingAt
    media { id title { romaji english userPreferred } genres }
  }
`;

const AIRING_CALENDAR_QUERY = `
  query AiringCalendarWeek($start: Int, $end: Int, $p0: Int, $p1: Int, $p2: Int) {
    p0: Page(page: $p0, perPage: 50) { ${AIRING_CALENDAR_FIELDS} }
    p1: Page(page: $p1, perPage: 50) { ${AIRING_CALENDAR_FIELDS} }
    p2: Page(page: $p2, perPage: 50) { ${AIRING_CALENDAR_FIELDS} }
  }
`;

const AIRING_CALENDAR_PAGE_QUERY = `
  query AiringCalendarWeekPage($start: Int, $end: Int, $page: Int) {
    Page(page: $page, perPage: 50) { ${AIRING_CALENDAR_FIELDS} }
  }
`;

// Three page aliases per request let a typical week fit in one origin call.
// 10 pages = 500 schedules/week. Measured weeks are well under that (a sample
// week was 109), while the old 6-page (300) cap was the first thing a busy
// season could hit.
const MAX_AIRING_PAGES = 10;

const AIRING_BATCH_PAGES = 3;

const MAX_AIRING_DAY_PAGES = 6;

// NOTE: AniList pageInfo.total for airingSchedules is unreliable (returns a
// capped 5000 for single-day windows), so day counts come from bucketing the
// week timestamps returned by getAiringWeekCounts.

interface AiringPageData<T> {
  items: T[];
  hasNextPage: boolean;
}

async function fetchAiringPage(
  start: number,
  end: number,
  page: number,
): Promise<AiringPageData<AiringScheduleNode>> {
  const parsed = await readAniList(airingDayResponseSchema, AIRING_DAY_QUERY, { start, end, page });
  return {
    items: compact(parsed.Page.airingSchedules),
    hasNextPage: parsed.Page.pageInfo.hasNextPage,
  };
}

async function fetchAiringDayBatch(
  start: number,
  end: number,
  startPage: number,
): Promise<AiringPageData<AiringScheduleNode>> {
  const parsed = await readAniList(airingDayBatchResponseSchema, AIRING_DAY_BATCH_QUERY, {
    start,
    end,
    p0: startPage,
    p1: startPage + 1,
    p2: startPage + 2,
  });
  const items: AiringScheduleNode[] = [];
  for (const page of [parsed.p0, parsed.p1, parsed.p2]) {
    items.push(...compact(page.airingSchedules));
    if (!page.pageInfo.hasNextPage) return { items, hasNextPage: false };
  }
  return { items, hasNextPage: true };
}

async function fetchAiringDayPairBatch(
  start: number,
  end: number,
  startPage: number,
): Promise<AiringPageData<AiringScheduleNode>> {
  const parsed = await readAniList(airingDayPairBatchResponseSchema, AIRING_DAY_PAIR_BATCH_QUERY, {
    start,
    end,
    p0: startPage,
    p1: startPage + 1,
  });
  const items: AiringScheduleNode[] = [];
  for (const page of [parsed.p0, parsed.p1]) {
    items.push(...compact(page.airingSchedules));
    if (!page.pageInfo.hasNextPage) return { items, hasNextPage: false };
  }
  return { items, hasNextPage: true };
}

async function fetchWeekCountsBatch(
  start: number,
  end: number,
  startPage: number,
): Promise<AiringPageData<number>> {
  const parsed = await readAniList(airingWeekCountsBatchResponseSchema, AIRING_WEEK_COUNTS_QUERY, {
    start,
    end,
    p0: startPage,
    p1: startPage + 1,
    p2: startPage + 2,
  });
  const items: number[] = [];
  for (const page of [parsed.p0, parsed.p1, parsed.p2]) {
    for (const schedule of compact(page.airingSchedules)) {
      if (!isAdultAiringGenres(schedule.media?.genres)) items.push(schedule.airingAt);
    }
    if (!page.pageInfo.hasNextPage) return { items, hasNextPage: false };
  }
  return { items, hasNextPage: true };
}

async function fetchWeekCountsPage(
  start: number,
  end: number,
  page: number,
): Promise<AiringPageData<number>> {
  const parsed = await readAniList(
    airingWeekCountsPageResponseSchema,
    AIRING_WEEK_COUNTS_PAGE_QUERY,
    { start, end, page },
  );
  return {
    items: compact(parsed.Page.airingSchedules)
      .filter((schedule) => !isAdultAiringGenres(schedule.media?.genres))
      .map((schedule) => schedule.airingAt),
    hasNextPage: parsed.Page.pageInfo.hasNextPage,
  };
}

async function fetchCalendarBatch(
  start: number,
  end: number,
  startPage: number,
): Promise<AiringPageData<AiringCalendarItem>> {
  const parsed = await readAniList(airingCalendarBatchResponseSchema, AIRING_CALENDAR_QUERY, {
    start,
    end,
    p0: startPage,
    p1: startPage + 1,
    p2: startPage + 2,
  });
  const items: AiringCalendarItem[] = [];
  for (const page of [parsed.p0, parsed.p1, parsed.p2]) {
    items.push(
      ...compact(page.airingSchedules).filter(
        (schedule) => schedule.media && !isAdultAiringGenres(schedule.media.genres),
      ),
    );
    if (!page.pageInfo.hasNextPage) return { items, hasNextPage: false };
  }
  return { items, hasNextPage: true };
}

async function fetchCalendarPage(
  start: number,
  end: number,
  page: number,
): Promise<AiringPageData<AiringCalendarItem>> {
  const parsed = await readAniList(airingCalendarPageResponseSchema, AIRING_CALENDAR_PAGE_QUERY, {
    start,
    end,
    page,
  });
  return {
    items: compact(parsed.Page.airingSchedules).filter(
      (schedule) => schedule.media && !isAdultAiringGenres(schedule.media.genres),
    ),
    hasNextPage: parsed.Page.pageInfo.hasNextPage,
  };
}

/**
 * Page through a 9-day airing window in three-page batches. The leftover page
 * (when the cap is not a multiple of three) falls back to the single-page query.
 */
async function paginateAiringWeek<T>(
  fetchBatch: (startPage: number) => Promise<AiringPageData<T>>,
  fetchPage: (page: number) => Promise<AiringPageData<T>>,
): Promise<{ items: T[]; truncated: boolean }> {
  const items: T[] = [];
  let page = 1;
  let hasNextPage = true;

  while (hasNextPage && page <= MAX_AIRING_PAGES) {
    if (MAX_AIRING_PAGES - page + 1 >= AIRING_BATCH_PAGES) {
      const result = await fetchBatch(page);
      items.push(...result.items);
      hasNextPage = result.hasNextPage;
      page += AIRING_BATCH_PAGES;
    } else {
      const result = await fetchPage(page);
      items.push(...result.items);
      hasNextPage = result.hasNextPage;
      page += 1;
    }
  }

  return { items, truncated: hasNextPage };
}

/** Timestamps across [start, end) - enough to derive accurate per-day counts. */
export async function getAiringWeekCounts(
  start: number,
  end: number,
): Promise<{ airingAts: number[]; truncated: boolean }> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.airingWeekItems(start));
  cacheLife("airing");

  const { items, truncated } = await paginateAiringWeek(
    (startPage) => fetchWeekCountsBatch(start, end, startPage),
    (page) => fetchWeekCountsPage(start, end, page),
  );
  if (truncated) {
    console.warn(
      `[airing] week counts ${start}..${end} hit MAX_AIRING_PAGES (${MAX_AIRING_PAGES}); day counts are truncated`,
    );
  }
  return { airingAts: items, truncated };
}

/** The week of episodes with just the identity/title the iCalendar feed uses. */
export async function getAiringCalendarItems(
  start: number,
  end: number,
): Promise<{ items: AiringCalendarItem[]; truncated: boolean; error?: SourceErrorInfo }> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.airingWeekItems(start));

  try {
    const { items, truncated } = await paginateAiringWeek(
      (startPage) => fetchCalendarBatch(start, end, startPage),
      (page) => fetchCalendarPage(start, end, page),
    );
    if (truncated) {
      console.warn(
        `[airing] calendar week ${start}..${end} hit MAX_AIRING_PAGES (${MAX_AIRING_PAGES}); calendar events are truncated`,
      );
    }
    cacheLife("airing");
    return { items, truncated };
  } catch (error) {
    // A thrown error leaves a `"use cache"` boundary as a redacted digest, so
    // classify it here and cache the short failure result for the route.
    const info = sourceErrorInfo(error);
    if (!info) throw error;
    cacheLife({ stale: 30, revalidate: 60, expire: 300 });
    return { items: [], truncated: false, error: info };
  }
}

/**
 * Full schedule rows for one day window, paged up to the day cap. This is the
 * only airing query that pulls full media rows (with streaming links) for the
 * day the reader actually sees.
 */
export async function getAiringDayItems(start: number, end: number): Promise<AiringScheduleNode[]> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.airingDayItems(start));
  cacheLife("airing");

  const items: AiringScheduleNode[] = [];
  const first = await fetchAiringPage(start, end, 1);
  items.push(...first.items);
  let hasNextPage = first.hasNextPage;
  let page = 2;

  while (hasNextPage && page <= MAX_AIRING_DAY_PAGES) {
    const remaining = MAX_AIRING_DAY_PAGES - page + 1;
    if (remaining >= AIRING_BATCH_PAGES) {
      const data = await fetchAiringDayBatch(start, end, page);
      items.push(...data.items);
      hasNextPage = data.hasNextPage;
      page += AIRING_BATCH_PAGES;
    } else if (remaining === 2) {
      const data = await fetchAiringDayPairBatch(start, end, page);
      items.push(...data.items);
      hasNextPage = data.hasNextPage;
      page += 2;
    } else {
      const data = await fetchAiringPage(start, end, page);
      items.push(...data.items);
      hasNextPage = data.hasNextPage;
      page += 1;
    }
  }

  if (hasNextPage) {
    console.warn(
      `[airing] day ${start}..${end} hit MAX_AIRING_DAY_PAGES (${MAX_AIRING_DAY_PAGES}); timeline is truncated`,
    );
  }

  return items;
}

/**
 * The seven-day rail shown above the schedule plus the selected day's full
 * schedule rows. Counts come from a timestamps-only week read (the rail needs
 * no media payloads); the selected day is fetched separately in full so a
 * slow week roll-up never blocks the timeline. The window is anchored at the
 * visitor's today (so TODAY stays in reach) unless the selected day is more
 * than a week out - or in the past - in which case the selection anchors it.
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
  return getAiringWeekCached(day, normalizeOffset(offsetMinutes), today);
}

async function getAiringWeekCached(
  day: string,
  offsetMinutes: number | undefined,
  today: string,
): Promise<{
  days: { day: string; count: number }[];
  schedules: Record<string, AiringScheduleNode[]>;
}> {
  "use cache: remote";
  const safeOffset = normalizeOffset(offsetMinutes);
  // ISO dates compare lexicographically = chronologically.
  const anchor = day >= today && day <= addDays(today, 6) ? today : day;
  const days = Array.from({ length: 7 }, (_, i) => addDays(anchor, i));

  // Fetch one canonical UTC window rather than a local-midnight window. A
  // local-day window shifts by the visitor offset, which made every timezone
  // create its own copy of the same week (and its own origin request). A
  // UTC day with one day of padding covers the full local week for every
  // offset (+-14h), so all visitors share the cached week.
  const windowStartDate = calendarDayToUtc(addDays(anchor, -1));
  const windowStart = windowStartDate ? Math.floor(windowStartDate.getTime() / 1000) : 0;
  const selectedBounds = getAiringDayBounds(day, safeOffset);
  // The *derived* slice is cached, not just the raw week it is built from: the
  // day bucketing and the per-day counts depend on the visitor offset, so
  // recomputing them per request was this file's one read outside the contract.
  // Include the tags of every underlying cached read so invalidating a week or
  // day source also refreshes this derived entry.
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.airingWeek(day, offsetMinutes ?? -1),
    ANIME_CACHE.airingWeekItems(windowStart),
    ...(selectedBounds ? [ANIME_CACHE.airingDayItems(selectedBounds.start)] : []),
  );
  cacheLife("airing");

  if (!windowStartDate) {
    return { days: days.map((d) => ({ day: d, count: 0 })), schedules: {} };
  }
  const [weekCounts, daySchedules] = await Promise.all([
    getAiringWeekCounts(windowStart, windowStart + 86400 * 9),
    selectedBounds
      ? getAiringDayItems(selectedBounds.start, selectedBounds.end)
      : Promise.resolve<AiringScheduleNode[]>([]),
  ]);

  const counts = new Array<number>(7).fill(0);
  const schedules: Record<string, AiringScheduleNode[]> = {};
  for (const airingAt of weekCounts.airingAts) {
    // Match the zone the window was fetched in: a visitor offset when known,
    // otherwise the runtime's zone (see calendarDayFromEpochLocal).
    const dayStr =
      safeOffset === undefined
        ? calendarDayFromEpochLocal(airingAt)
        : calendarDayFromEpoch(airingAt, safeOffset);
    const idx = days.indexOf(dayStr);
    if (idx >= 0) counts[idx] = (counts[idx] ?? 0) + 1;
  }

  const filteredDaySchedules = daySchedules.filter(
    (schedule) => schedule.media && !isAdultAiringGenres(schedule.media.genres),
  );
  const selectedIndex = days.indexOf(day);
  if (selectedIndex >= 0 && selectedBounds) {
    // The selected day comes from its own light fetch, so its count and rows
    // stay exact even when the week roll-up hit its page cap. Adult/null-media
    // rows are dropped here once so the cached slice is safe for every consumer.
    counts[selectedIndex] = filteredDaySchedules.length;
    schedules[day] = filteredDaySchedules;
  }

  for (const d of days) schedules[d] ??= [];

  return {
    days: days.map((d, i) => ({ day: d, count: counts[i] ?? 0 })),
    schedules,
  };
}
