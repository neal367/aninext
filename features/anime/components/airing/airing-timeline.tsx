"use client";

import { CalendarIcon, CalendarPlusIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { LocalTime } from "@/components/ui/local-time";
import { Skeleton } from "@/components/ui/skeleton";
import { type AiringContext } from "@/features/anime/lib/airing";
import { formatFormat, getTimezoneLabel } from "@/features/anime/lib/media-helpers";
import { calendarDayNow, calendarDayToUtc, getLocalOffsetMinutes, hourInOffset } from "@/lib/date";
import { cn } from "@/lib/utils";

import { useNow } from "../../hooks/use-now";
import { EmptyState } from "../shared/empty-state";
import { ScheduleRow, formatAgo, getPhase, isAdultContent } from "./airing-schedule-row";

import type { AiringScheduleNode } from "@/features/anime/types/anime";

const FORMAT_FILTERS = ["ALL", "TV", "TV_SHORT", "MOVIE", "OVA", "ONA", "SPECIAL"] as const;

function formatDayLabel(day: string): string {
  // Parsed and formatted in UTC: staging this in the runtime's zone shifted the
  // weekday for anyone whose offset crosses the parse boundary.
  const date = calendarDayToUtc(day);
  if (!date) return day;
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

function formatFilterLabel(filter: (typeof FORMAT_FILTERS)[number]): string {
  if (filter === "ALL") return "All";
  return formatFormat(filter);
}

interface Band {
  hour: number;
  items: AiringScheduleNode[];
}

export function AiringTimeline({
  day,
  schedules,
  context,
}: {
  day: string;
  schedules: AiringScheduleNode[];
  context: AiringContext;
}) {
  "use memo";
  const now = useNow();
  const [browserOffset, setBrowserOffset] = useState(0);

  useEffect(() => {
    if (context.offsetMinutes === undefined) setBrowserOffset(getLocalOffsetMinutes());
  }, [context.offsetMinutes]);

  const offset = context.offsetMinutes ?? browserOffset;
  const isToday = useMemo(() => day === calendarDayNow(offset), [day, offset]);
  const timezone = useMemo(() => getTimezoneLabel(offset), [offset]);
  const [formatFilter, setFormatFilter] = useState<(typeof FORMAT_FILTERS)[number]>("ALL");
  const didAutoScroll = useRef(false);

  const visible = useMemo(
    () => schedules.filter((schedule) => schedule.media && !isAdultContent(schedule.media)),
    [schedules],
  );
  const filtered = useMemo(
    () =>
      formatFilter === "ALL"
        ? visible
        : visible.filter((schedule) => schedule.media?.format === formatFilter),
    [visible, formatFilter],
  );
  const sorted = useMemo(() => [...filtered].sort((a, b) => a.airingAt - b.airingAt), [filtered]);

  const bands = useMemo<Band[]>(() => {
    const map = new Map<number, AiringScheduleNode[]>();
    for (const schedule of sorted) {
      const hour = hourInOffset(schedule.airingAt, offset);
      const list = map.get(hour) ?? [];
      list.push(schedule);
      map.set(hour, list);
    }
    return [...map.entries()].sort((a, b) => a[0] - b[0]).map(([hour, items]) => ({ hour, items }));
  }, [sorted, offset]);

  const liveCount = useMemo(
    () => sorted.filter((schedule) => getPhase(schedule.airingAt, now) === "live").length,
    [sorted, now],
  );

  useEffect(() => {
    if (!isToday || didAutoScroll.current || bands.length === 0) return;
    const firstUpcomingBand = bands.find((band) =>
      band.items.some((schedule) => getPhase(schedule.airingAt, now) === "upcoming"),
    );
    const element = firstUpcomingBand
      ? document.getElementById(`band-${firstUpcomingBand.hour}`)
      : document.getElementById("now-indicator");
    if (element && element.getBoundingClientRect().top > window.innerHeight * 0.82) {
      didAutoScroll.current = true;
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [isToday, bands, now]);

  if (visible.length === 0) {
    return <EmptyState icon={CalendarIcon} title="Nothing airing this day" />;
  }

  return (
    <section className="space-y-6" aria-label="Day lineup">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-soft pb-4">
        <div>
          <h2 className="display text-3xl sm:text-4xl">
            {isToday ? "Today" : formatDayLabel(day)}
          </h2>
          <p className="mt-1.5 font-mono text-[0.8125rem] uppercase tracking-[0.12em] text-muted-foreground">
            {sorted.length} {sorted.length === 1 ? "episode" : "episodes"}
            {liveCount > 0 && <span className="text-signal"> · {liveCount} live</span>}
            <span className="text-muted-foreground"> · {timezone}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <a
            href="/airing/calendar.ics"
            download
            className="inline-flex min-h-8 shrink-0 items-center gap-1.5 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground focus-ring"
          >
            <CalendarPlusIcon aria-hidden="true" className="size-3.5" />
            Calendar
          </a>

          <div
            className="no-scrollbar flex items-center gap-4 overflow-x-auto max-sm:[mask-image:linear-gradient(to_right,black_88%,transparent)]"
            role="group"
            aria-label="Filter by format"
          >
            {FORMAT_FILTERS.map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setFormatFilter(filter)}
                aria-pressed={formatFilter === filter}
                className={cn(
                  "relative shrink-0 rounded-t-[2px] border-b px-1.5 pb-1 font-mono text-[0.8125rem] uppercase tracking-[0.14em] transition-colors before:absolute before:-inset-x-1 before:-inset-y-2.5 before:content-['']",
                  formatFilter === filter
                    ? "border-signal text-foreground"
                    : "border-transparent text-muted-foreground hover:border-border hover:bg-surface-1/60 hover:text-foreground",
                )}
              >
                {formatFilterLabel(filter)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {sorted.length === 0 ? (
        <EmptyState
          icon={CalendarIcon}
          title={`No ${formatFilterLabel(formatFilter)} airing`}
          description="Try another format."
        />
      ) : (
        bands.map((band, index) => {
          const phases = band.items.map((schedule) => getPhase(schedule.airingAt, now));
          const hasUpcoming = phases.includes("upcoming");
          const hasLive = phases.includes("live");
          const isNext =
            hasUpcoming &&
            !bands
              .slice(0, index)
              .some((previous) =>
                previous.items.some((schedule) => getPhase(schedule.airingAt, now) === "upcoming"),
              );

          return (
            <div key={band.hour} className="space-y-1">
              {isToday && isNext && (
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
                    timestamp={now}
                    offsetMinutes={offset}
                    className="font-mono text-[0.8125rem] font-semibold tabular-nums text-signal"
                  />
                  <span className="h-px flex-1 bg-signal/20" />
                  <span className="font-mono text-[0.75rem] uppercase tracking-[0.16em] text-muted-foreground">
                    Now
                  </span>
                </div>
              )}

              <div id={`band-${band.hour}`} className="flex scroll-mt-40 items-center gap-3 pt-3">
                <span
                  className={cn(
                    "font-mono text-sm font-semibold tabular-nums tracking-tight",
                    hasLive ? "text-signal" : "text-foreground",
                  )}
                >
                  {String(band.hour).padStart(2, "0")}:00
                </span>
                <span className="h-px flex-1 bg-border-soft" />
                <span className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-muted-foreground">
                  {band.items.length}
                </span>
              </div>

              <div>
                {band.items.map((item) => (
                  <ScheduleRow
                    key={`${item.media!.id}-${item.episode}`}
                    item={item}
                    now={now}
                    offsetMinutes={offset}
                  />
                ))}
              </div>
            </div>
          );
        })
      )}
    </section>
  );
}

/** Representative hour-band count for the pre-data shell (see the note inside). */
const DEFAULT_BANDS = 3;

export function AiringTimelineSkeleton() {
  return (
    <section className="space-y-6" aria-label="Day lineup">
      <div className="border-b border-border-soft pb-4">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="mt-2 h-3 w-56" />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {Array.from({ length: FORMAT_FILTERS.length }).map((_, index) => (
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
            <div key={row} className="flex items-center gap-4 border-b border-border-soft py-3">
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
