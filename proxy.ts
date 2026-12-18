import {
  isAiringDayWithinWindow,
  parseAiringOffset,
  parseDayParam,
} from "@/features/anime/lib/airing";
import { todayInOffset } from "@/lib/date";

import type { NextRequest } from "next/server";

// The airing routes run after the PPR shell, so a redirect there streams as a
// 200 client handoff. Resolve invalid/out-of-window days before rendering.
export function proxy(request: NextRequest): Response | undefined {
  const { pathname, searchParams } = request.nextUrl;
  if (pathname === "/airing/calendar.ics") return;

  const offset = parseAiringOffset(request.cookies.get("tz_offset")?.value);
  const today = todayInOffset(offset);
  const redirect = (day: string) => {
    // Carry surviving query params (e.g. ?format=tv, legacy ?offset=) onto the
    // canonical day URL; `day` itself is represented by the path.
    const params = new URLSearchParams(searchParams);
    params.delete("day");
    const query = params.toString();
    return Response.redirect(
      new URL(`/airing/${day}${query ? `?${query}` : ""}`, request.url),
      307,
    );
  };

  if (pathname === "/airing") {
    const requested = parseDayParam(searchParams.get("day") ?? undefined);
    return requested && isAiringDayWithinWindow(requested, today)
      ? redirect(requested)
      : redirect(today);
  }

  const day = parseDayParam(pathname.slice("/airing/".length));
  if (!day || !isAiringDayWithinWindow(day, today)) return redirect(today);
  return undefined;
}

export const config = {
  matcher: ["/airing", "/airing/:path*"],
};
