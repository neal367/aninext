import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  AiringDayView,
  AiringDayViewSkeleton,
} from "@/features/anime/components/airing/airing-day-view";
import {
  isAiringDayWithinWindow,
  parseAiringFormat,
  parseAiringOffset,
  parseDayParam,
} from "@/features/anime/lib/airing";
import { todayInOffset } from "@/lib/date";

import type { Metadata, Route } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/airing/[day]">, "params">): Promise<Metadata> {
  const { day } = await params;
  const validDay = parseDayParam(day);
  if (!validDay) return {};
  return {
    title: `Airing schedule for ${validDay}`,
    description: `Anime airing on ${validDay}.`,
    alternates: { canonical: `/airing/${validDay}` },
    openGraph: {
      title: `Airing schedule for ${validDay}`,
      description: `Anime airing on ${validDay}.`,
      type: "website",
    },
  };
}

export default function AiringDayPage({
  params,
  searchParams,
}: Pick<PageProps<"/airing/[day]">, "params" | "searchParams">) {
  return (
    <PageTransition>
      <ErrorBoundary title="Airing schedule failed to load">
        <RevealSuspense fallback={<AiringDayViewSkeleton />}>
          <AiringDayResolver params={params} searchParams={searchParams} />
        </RevealSuspense>
      </ErrorBoundary>
    </PageTransition>
  );
}

async function AiringDayResolver({
  params,
  searchParams,
}: Pick<PageProps<"/airing/[day]">, "params" | "searchParams">) {
  await io();
  const [{ day: rawDay }, sp, cookieStore] = await Promise.all([params, searchParams, cookies()]);

  // Invalid or out-of-window days normalize to today. Legacy `?offset=` links
  // normalize to the clean canonical day URL — timezone now resolves from the
  // `tz_offset` cookie, never the URL.
  const cookieOffset = cookieStore.get("tz_offset")?.value;
  const resolvedOffset = cookieOffset ? parseAiringOffset(cookieOffset) : undefined;
  const today = todayInOffset(resolvedOffset);
  const day = parseDayParam(rawDay);
  if (!day || !isAiringDayWithinWindow(day, today)) redirect(`/airing/${today}` as Route);
  const formatFilter = parseAiringFormat(sp["format"]);
  if (typeof sp["offset"] === "string") {
    const legacy = new URLSearchParams();
    if (formatFilter !== "ALL") legacy.set("format", formatFilter.toLowerCase());
    const query = legacy.toString();
    redirect(`/airing/${day}${query ? `?${query}` : ""}` as Route);
  }
  return <AiringDayView day={day} offsetMinutes={resolvedOffset} formatFilter={formatFilter} />;
}
