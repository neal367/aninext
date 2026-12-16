import { connection } from "next/server";

import { getAnimeCalendar } from "@/features/anime/anime-queries";
import { parseEntityId } from "@/features/anime/lib/entity";
import { airingCalendar } from "@/features/anime/lib/ics";
import { calendarErrorResponse, calendarUnavailableResponse } from "@/lib/calendar-response";

/** One anime's upcoming episodes as an iCalendar feed. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await connection();

  const { id } = await params;
  const animeId = parseEntityId(id);
  if (animeId === null) return new Response("Not found", { status: 404 });

  let calendar: Awaited<ReturnType<typeof getAnimeCalendar>>;
  try {
    calendar = await getAnimeCalendar(animeId);
  } catch (error) {
    const response = calendarErrorResponse(error);
    if (response) return response;
    throw error;
  }
  if (calendar && "error" in calendar) return calendarUnavailableResponse(calendar.error);
  if (!calendar) return new Response("Not found", { status: 404 });

  const items = calendar.schedule.map((node) => ({ ...node, media: calendar.media }));
  const body = airingCalendar(items, Math.floor(Date.now() / 1000));

  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="aninext-${animeId}.ics"`,
      "Cache-Control": "public, max-age=1800, s-maxage=1800, stale-while-revalidate=2592000",
    },
  });
}
