import { connection } from "next/server";

import { getAiringCalendarItems } from "@/features/anime/anime-queries";
import { airingCalendar } from "@/features/anime/lib/ics";
import { calendarErrorResponse, calendarUnavailableResponse } from "@/lib/calendar-response";
import { calendarDayToUtc, epochSecondsForDayStart, formatUtcDay } from "@/lib/date";

/**
 * Seven days of airing events as an iCalendar feed.
 *
 * The day-aligned window keeps the cached AniList read stable; `connection()`
 * makes the current-day read request-time rather than a prerender capture.
 */
export async function GET() {
  await connection();

  const now = Math.floor(Date.now() / 1000);
  const today = formatUtcDay(new Date(now * 1000));
  const start = epochSecondsForDayStart(today) ?? now;
  // Share the airing page's padded 9-day UTC window, then trim to this feed's
  // seven-day range; a separate 7-day window was a second origin cache entry.
  const paddedStartDate = calendarDayToUtc(today);
  const paddedStart = paddedStartDate
    ? Math.floor(paddedStartDate.getTime() / 1000) - 86_400
    : start - 86_400;

  let airing: Awaited<ReturnType<typeof getAiringCalendarItems>>;
  try {
    airing = await getAiringCalendarItems(paddedStart, paddedStart + 9 * 86_400);
  } catch (error) {
    const response = calendarErrorResponse(error);
    if (response) return response;
    throw error;
  }
  if (airing.error) return calendarUnavailableResponse(airing.error);

  const feedEnd = now + 7 * 86_400;
  const feedItems = airing.items.filter((item) => item.airingAt >= now && item.airingAt < feedEnd);
  const body = airingCalendar(feedItems, now);

  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="aninext-airing.ics"',
      "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=2592000",
    },
  });
}
