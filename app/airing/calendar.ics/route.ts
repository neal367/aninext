import { connection } from "next/server";

import { getAiringWeekItems } from "@/features/anime/anime-queries";
import { airingCalendar } from "@/features/anime/lib/ics";
import { epochSecondsForDayStart, formatUtcDay } from "@/lib/date";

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
  const end = start + 7 * 86_400;
  const { items } = await getAiringWeekItems(start, end);
  const body = airingCalendar(items, now);

  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="aninext-airing.ics"',
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
