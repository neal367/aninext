import { connection } from "next/server";

import { SourceErrorPanel } from "@/components/ui/source-error";
import { getAiringWeek } from "@/features/anime/anime-queries";
import {
  createAiringContext,
  getVisibleAiringSchedules,
  type AiringFormatFilter,
} from "@/features/anime/lib/airing";
import { safeRead } from "@/features/anime/lib/safe-read";
import { calendarDayNow, hourInOffset } from "@/lib/date";

import { AiringDayStrip, AiringDayStripSkeleton } from "./airing-day-strip";
import { AiringNow, AiringNowSkeleton } from "./airing-now";
import { AiringTimeline, AiringTimelineSkeleton } from "./airing-timeline";

export async function AiringDayView(props: {
  day: string;
  offsetMinutes?: number | undefined;
  formatFilter?: AiringFormatFilter | undefined;
}) {
  const { day } = props;
  // The only place the clock is read. `getAiringWeek` is cached, and a cached
  // body cannot read "today" — it would capture the day it first ran and keep
  // anchoring on it forever. So the caller resolves it and passes it down.
  // `connection()` first: `new Date()` in `todayInOffset`'s default parameter
  // is evaluated at call time, and without a request-time boundary the
  // prerender's clock instrumentation aborts this render.
  await connection();
  const context = createAiringContext(day, props.offsetMinutes);

  // The rail's counts and the selected day's full rows come from two light
  // cached reads fetched together; switching days reuses the shared counts cache.
  // The route resolves an invalid/missing day to a redirect before rendering
  // this, so a failure here is the source being down, never a bad URL.
  const result = await safeRead(() => getAiringWeek(day, props.offsetMinutes, context.today));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;

  const week = result.data;
  const schedules = week.schedules[day] ?? [];
  const nowSeconds = Date.now() / 1000;
  const bandHours = [
    ...new Set(
      getVisibleAiringSchedules(schedules, props.formatFilter ?? "ALL").map((schedule) =>
        hourInOffset(schedule.airingAt, context.offset),
      ),
    ),
  ].sort((a, b) => a - b);
  const isTodayDay = day === calendarDayNow(context.offset, new Date(nowSeconds * 1000));

  return (
    <div className="space-y-8">
      {/* Stable across day switches — only the highlight/`currentDay` changes,
          so the sticky rail never remounts or flickers. */}
      <AiringDayStrip
        currentDay={day}
        week={week.days}
        today={context.today}
        bandHours={bandHours}
        nowHour={hourInOffset(nowSeconds, context.offset)}
        isTodayDay={isTodayDay}
      />

      <div className="space-y-8">
        <AiringNow
          schedules={schedules}
          // Keep the hero on the same resolved offset as the timeline and day
          // strip. Passing the raw cookie (undefined on a first visit) let it
          // format in the browser zone while the bands stayed on the UTC
          // fallback, so the two halves of the page disagreed until the next
          // navigation.
          offsetMinutes={context.offset}
          initialNow={nowSeconds}
        />
        <AiringTimeline
          day={day}
          schedules={schedules}
          context={context}
          formatFilter={props.formatFilter ?? "ALL"}
          nowSeconds={nowSeconds}
        />
      </div>
    </div>
  );
}

export function AiringDayViewSkeleton() {
  return (
    <div className="space-y-8">
      <AiringDayStripSkeleton />
      <AiringNowSkeleton />
      <AiringTimelineSkeleton />
    </div>
  );
}
