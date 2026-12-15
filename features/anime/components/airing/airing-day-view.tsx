import { connection } from "next/server";

import { Crossfade } from "@/components/ui/crossfade";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getAiringWeek } from "@/features/anime/anime-queries";
import { createAiringContext, type AiringFormatFilter } from "@/features/anime/lib/airing";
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

  // One week-long fetch covers the rail AND the selected day — switching days
  // (within the week) re-renders from this cached slice instead of re-fetching.
  // The route resolves an invalid/missing day to a redirect before rendering
  // this, so a failure here is the source being down, never a bad URL.
  const result = await safeRead(() => getAiringWeek(day, props.offsetMinutes, context.today));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;

  const week = result.data;
  const schedules = week.schedules[day] ?? [];
  const nowSeconds = Date.now() / 1000;
  const bandHours = [
    ...new Set(
      schedules
        .filter((schedule) => schedule.media)
        .map((schedule) => hourInOffset(schedule.airingAt, context.offset)),
    ),
  ].sort((a, b) => a - b);
  const isTodayDay = day === calendarDayNow(context.offset, new Date(nowSeconds * 1000));

  return (
    <div className="space-y-10">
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

      {/* Keyed by day: only the day-dependent content remounts and crossfades. */}
      <Crossfade key={day} name="airing-day">
        <div className="space-y-10">
          <AiringNow
            schedules={schedules}
            offsetMinutes={context.offsetMinutes}
            initialNow={nowSeconds}
          />
          <Crossfade key={props.formatFilter ?? "ALL"} name="airing-format">
            <AiringTimeline
              day={day}
              schedules={schedules}
              context={context}
              formatFilter={props.formatFilter ?? "ALL"}
              nowSeconds={nowSeconds}
            />
          </Crossfade>
        </div>
      </Crossfade>
    </div>
  );
}

export function AiringDayViewSkeleton() {
  return (
    <div className="space-y-10">
      <AiringDayStripSkeleton />
      <AiringNowSkeleton />
      <AiringTimelineSkeleton />
    </div>
  );
}
