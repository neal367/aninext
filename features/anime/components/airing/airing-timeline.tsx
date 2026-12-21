"use client";

import { CalendarIcon, CalendarPlusIcon } from "lucide-react";
import Link from "next/link";

import { Crossfade } from "@/components/ui/crossfade";
import { LocalTime } from "@/components/ui/local-time";
import { ScrollActiveNav } from "@/components/ui/scroll-active-nav";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AIRING_FORMAT_FILTERS,
  getVisibleAiringSchedules,
  type AiringContext,
  type AiringFormatFilter,
} from "@/features/anime/lib/airing";
import { formatFormat, getTimezoneLabel } from "@/features/anime/lib/media-helpers";
import { calendarDayNow, calendarDayToUtc, hourInOffset } from "@/lib/date";
import { getDateTimeFormat } from "@/lib/intl-formatters";
import { cn } from "@/lib/utils";

import { useNowSelector } from "../../hooks/use-now";
import { EmptyState } from "../shared/empty-state";
import { AiringAutoScroll } from "./airing-autoscroll";
import { ScheduleRow, getPhase } from "./airing-schedule-row";

import type { AiringScheduleNode, VisibleAiringSchedule } from "@/features/anime/types/anime";
import type { Route } from "next";

/**
 * Live day lineup. The initial clock is server-rendered from the resolved
 * visitor offset; the timeline then shares useNow with the hero so bands,
 * phases and countdowns cross the same boundary at the same moment. The format filter is URL state
 * (`?format=`) so switching re-renders from the cached week slice instead
 * of shipping the schedule to a client filter. First-visit band labels use
 * the server offset until the tz cookie lands, then self-correct.
 */
interface TimelineBand {
  hour: number;
  items: VisibleAiringSchedule[];
  maxAiringAt: number;
  previousMaxAiringAt: number;
}

function AiringLiveCount({
  sorted,
  initialNow,
}: {
  sorted: readonly VisibleAiringSchedule[];
  initialNow: number;
}) {
  "use memo";
  const liveCount = useNowSelector((now) => {
    let count = 0;
    for (const schedule of sorted) {
      if (getPhase(schedule.airingAt, now) === "live") count += 1;
    }
    return count;
  }, initialNow);
  return liveCount > 0 ? <span className="text-signal"> · {liveCount} live</span> : null;
}

function AiringNowMarker({
  initialNow,
  offsetMinutes,
}: {
  initialNow: number;
  offsetMinutes: number;
}) {
  "use memo";
  const minute = useNowSelector((now) => Math.floor(now / 60), initialNow);
  return (
    <div
      id="now-indicator"
      className="flex items-center gap-3 py-1"
      role="separator"
      aria-label="Current time"
    >
      <span className="relative flex size-2 items-center justify-center">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-signal opacity-60" />
        <span className="relative inline-flex size-1 rounded-full bg-signal" />
      </span>
      <LocalTime
        timestamp={minute * 60}
        offsetMinutes={offsetMinutes}
        className="font-mono text-[0.8125rem] tabular-nums text-signal"
      />
      <span className="h-px flex-1 bg-signal/20" />
      <span className="font-mono text-[0.75rem] uppercase tracking-[0.16em] text-muted-foreground">
        Now
      </span>
    </div>
  );
}

function AiringBand({
  band,
  isToday,
  initialNow,
  offsetMinutes,
}: {
  band: TimelineBand;
  isToday: boolean;
  initialNow: number;
  offsetMinutes: number;
}) {
  "use memo";
  const status = useNowSelector((now) => {
    const hasLive = band.items.some((item) => getPhase(item.airingAt, now) === "live");
    const isNext = isToday && band.maxAiringAt > now && band.previousMaxAiringAt <= now;
    return `${hasLive ? "1" : "0"}${isNext ? "1" : "0"}`;
  }, initialNow);
  const hasLive = status[0] === "1";
  const isNext = status[1] === "1";

  return (
    <div className="space-y-2">
      {isNext && <AiringNowMarker initialNow={initialNow} offsetMinutes={offsetMinutes} />}

      <div
        id={`band-${band.hour}`}
        className="flex scroll-mt-40 items-center gap-3 rounded-[3px] border border-border-soft/50 bg-surface-1/25 px-4 py-2.5"
      >
        <span
          className={cn(
            "font-mono text-sm tabular-nums tracking-tight",
            hasLive ? "text-signal" : "text-foreground",
          )}
        >
          {String(band.hour).padStart(2, "0")}:00
        </span>
        <span className="h-px flex-1 bg-border-soft" />
        <span className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-muted-foreground">
          {band.items.length} {band.items.length === 1 ? "episode" : "episodes"}
        </span>
      </div>

      <div className="overflow-hidden rounded-[3px] border border-border-soft/50 bg-surface-1/10">
        {band.items.map((item) => (
          <ScheduleRow
            key={`${item.media.id}-${item.episode}`}
            item={item}
            initialNow={initialNow}
            offsetMinutes={offsetMinutes}
          />
        ))}
      </div>
    </div>
  );
}

export function AiringTimeline({
  day,
  schedules,
  context,
  formatFilter,
  nowSeconds,
}: {
  day: string;
  schedules: AiringScheduleNode[];
  context: AiringContext;
  formatFilter: AiringFormatFilter;
  nowSeconds: number;
}) {
  "use memo";
  const offset = context.offset;
  const isToday = day === calendarDayNow(offset, new Date(nowSeconds * 1000));
  const timezone = getTimezoneLabel(offset);

  const visible = getVisibleAiringSchedules(schedules, "ALL");
  const filtered = getVisibleAiringSchedules(schedules, formatFilter);
  const sorted = [...filtered].sort((a, b) => a.airingAt - b.airingAt);

  const bandMap = new Map<number, VisibleAiringSchedule[]>();
  for (const schedule of sorted) {
    const hour = hourInOffset(schedule.airingAt, offset);
    const list = bandMap.get(hour) ?? [];
    list.push(schedule);
    bandMap.set(hour, list);
  }
  const bands: TimelineBand[] = [];
  let previousMaxAiringAt = Number.NEGATIVE_INFINITY;
  for (const [hour, items] of [...bandMap.entries()].sort((a, b) => a[0] - b[0])) {
    const maxAiringAt = items.reduce(
      (max, item) => Math.max(max, item.airingAt),
      Number.NEGATIVE_INFINITY,
    );
    bands.push({ hour, items, maxAiringAt, previousMaxAiringAt });
    previousMaxAiringAt = Math.max(previousMaxAiringAt, maxAiringAt);
  }

  // Capture the mount-time auto-scroll target once; AiringAutoScroll ignores
  // later target changes on purpose so a reader mid-list is never moved.
  const firstUpcoming = bands.find((band) =>
    band.items.some((schedule) => getPhase(schedule.airingAt, nowSeconds) === "upcoming"),
  );
  const lastBand = bands.at(-1);
  const autoScrollTarget = isToday
    ? firstUpcoming
      ? `band-${firstUpcoming.hour}`
      : lastBand
        ? `band-${lastBand.hour}`
        : null
    : null;

  const formatHref = (filter: AiringFormatFilter) =>
    (filter === "ALL"
      ? `/airing/${day}`
      : `/airing/${day}?format=${filter.toLowerCase()}`) as Route;

  if (visible.length === 0) {
    return <EmptyState icon={CalendarIcon} title="Nothing airing this day" />;
  }

  return (
    <section className="space-y-6" aria-label="Day lineup">
      {autoScrollTarget && <AiringAutoScroll targetId={autoScrollTarget} />}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="display text-3xl sm:text-4xl">
            {isToday ? "Today" : formatDayLabel(day)}
          </h2>
          <p className="mt-2 font-mono text-[0.8125rem] uppercase tracking-[0.12em] text-muted-foreground">
            {sorted.length} {sorted.length === 1 ? "episode" : "episodes"}
            <AiringLiveCount sorted={sorted} initialNow={nowSeconds} />
            <span className="text-muted-foreground"> · {timezone}</span>
          </p>
        </div>

        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto">
          <a
            href="/airing/calendar.ics"
            download
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-[2px] border border-border-soft bg-surface-1/20 px-3 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:border-signal/50 hover:text-signal focus-ring"
          >
            <CalendarPlusIcon aria-hidden="true" className="size-3.5" />
            Calendar
          </a>

          <ScrollActiveNav
            className="no-scrollbar flex min-w-0 max-w-full items-center gap-1 overflow-x-auto rounded-[2px] border border-border-soft/70 bg-surface-1/20 p-1 max-sm:[mask-image:linear-gradient(to_right,black_88%,transparent)]"
            role="group"
            aria-label="Filter by format"
          >
            {AIRING_FORMAT_FILTERS.map((filter) => (
              <Link
                key={filter}
                href={formatHref(filter)}
                scroll={false}
                {...(formatFilter === filter ? { "aria-current": "true" as const } : {})}
                className={cn(
                  "relative inline-flex min-h-8 shrink-0 items-center rounded-[2px] px-2.5 font-mono text-[0.75rem] uppercase tracking-[0.12em] transition-colors before:absolute before:-inset-x-0.5 before:-inset-y-1.5 before:content-[''] focus-ring",
                  formatFilter === filter
                    ? "bg-signal text-signal-foreground"
                    : "text-muted-foreground hover:bg-surface-1 hover:text-signal",
                )}
              >
                {formatFilterLabel(filter)}
              </Link>
            ))}
          </ScrollActiveNav>
        </div>
      </div>

      <Crossfade key={`${day}:${formatFilter}`} name="airing-lineup">
        {sorted.length === 0 ? (
          <EmptyState
            icon={CalendarIcon}
            title={`No ${formatFilterLabel(formatFilter)} airing`}
            description="Try another format."
          />
        ) : (
          <div className="space-y-6">
            {bands.map((band) => (
              <AiringBand
                key={band.hour}
                band={band}
                isToday={isToday}
                initialNow={nowSeconds}
                offsetMinutes={offset}
              />
            ))}
          </div>
        )}
      </Crossfade>
    </section>
  );
}

const DAY_LABEL_OPTIONS: Intl.DateTimeFormatOptions = {
  weekday: "long",
  month: "long",
  day: "numeric",
};

function formatDayLabel(day: string): string {
  // Parsed and formatted in UTC: staging this in the runtime's zone shifted the
  // weekday for anyone whose offset crosses the parse boundary.
  const date = calendarDayToUtc(day);
  if (!date) return day;
  return getDateTimeFormat("airing-day-label", "en-US", DAY_LABEL_OPTIONS, "UTC").format(date);
}

function formatFilterLabel(filter: AiringFormatFilter): string {
  if (filter === "ALL") return "All";
  return formatFormat(filter);
}

/** Representative hour-band count for the pre-data shell (see the note inside). */
const DEFAULT_BANDS = 3;

export function AiringTimelineSkeleton() {
  return (
    <section className="space-y-6" aria-label="Day lineup">
      <div className="pb-4">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="mt-2 h-3 w-56" />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {Array.from({ length: AIRING_FORMAT_FILTERS.length }).map((_, index) => (
          <Skeleton key={index} className="h-4 w-10" />
        ))}
      </div>
      {/* The band count is unknowable before the day resolves (a quiet day has
          one, a premiere night eight), so this reserves a representative day
          rather than the literal count — matching the rows per band is what
          keeps the swap from jumping. */}
      {Array.from({ length: DEFAULT_BANDS }).map((_, band) => (
        <div key={band} className="space-y-2">
          <div className="flex items-center gap-3">
            <Skeleton className="h-4 w-10" />
            <Skeleton className="h-px flex-1" />
          </div>
          {Array.from({ length: band === 1 ? 2 : 1 }).map((_, row) => (
            <div key={row} className="flex items-center gap-4 py-3">
              <div className="flex w-14 shrink-0 flex-col items-center gap-1">
                <Skeleton className="h-4 w-10" />
                <Skeleton className="h-2 w-7" />
              </div>
              <Skeleton className="aspect-[2/3] w-14" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-3/4 max-w-sm" />
                <Skeleton className="h-2.5 w-32" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}
