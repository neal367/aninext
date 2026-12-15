import Link from "next/link";

import { ScrollActiveNav } from "@/components/ui/scroll-active-nav";
import { calendarDayToUtc } from "@/lib/date";
import { cn } from "@/lib/utils";

import type { Route } from "next";

/**
 * Server-rendered week rail: day links, today marker, and hour-band jump
 * chips. All values are resolved at request time from the validated visitor
 * offset, so the schedules payload never serializes into this component.
 * On a first visit (no tz cookie yet) bands use the server offset and
 * correct themselves on the next navigation once the cookie lands.
 */
export function AiringDayStrip({
  currentDay,
  week,
  today,
  bandHours,
  nowHour,
  isTodayDay,
}: {
  currentDay: string;
  week: { day: string; count: number }[];
  today: string;
  bandHours: number[];
  nowHour: number;
  isTodayDay: boolean;
}) {
  return (
    <div className="sticky top-14 z-40 -mx-4 bg-background/85 backdrop-blur-2xl sm:-mx-7 lg:-mx-10">
      <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-7 lg:px-10">
        <ScrollActiveNav
          className="no-scrollbar flex items-end gap-1 overflow-x-auto max-sm:[mask-image:linear-gradient(to_right,black_90%,transparent)]"
          aria-label="Airing days"
        >
          {week.map(({ day, count }) => {
            const date = calendarDayToUtc(day) ?? new Date(day);
            const isToday = day === today;
            const isSelected = day === currentDay;
            return (
              <Link
                key={day}
                href={`/airing/${day}` as Route}
                {...(isSelected ? { prefetch: false } : {})}
                {...(isSelected ? { "aria-current": "date" as const } : {})}
                className={cn(
                  "group relative flex min-w-[4rem] snap-start flex-col items-center gap-0.5 rounded-[2px] px-2 pb-2.5 pt-3 transition-colors sm:min-w-0 sm:flex-1",
                  isSelected
                    ? "text-foreground"
                    : "text-muted-foreground hover:bg-surface-1/70 hover:text-foreground",
                )}
              >
                <span
                  className={cn(
                    "font-mono text-[0.75rem] uppercase tracking-[0.16em]",
                    isToday ? "text-signal" : "opacity-60 group-hover:opacity-100",
                  )}
                >
                  {date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}
                </span>
                <span
                  className={cn(
                    "font-serif text-2xl leading-none tabular-nums sm:text-3xl",
                    isSelected ? "text-signal" : "text-foreground",
                  )}
                >
                  {date.getUTCDate()}
                </span>
                <span
                  className={cn(
                    "font-mono text-[0.6875rem] uppercase tracking-[0.1em]",
                    isToday ? "text-signal" : "text-muted-foreground",
                  )}
                >
                  {isToday ? "Today" : count > 0 ? count : "—"}
                </span>
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-1 -bottom-px h-px rounded-full bg-signal"
                  />
                )}
              </Link>
            );
          })}
        </ScrollActiveNav>

        {bandHours.length > 0 && (
          <nav
            className="no-scrollbar flex items-center gap-4 overflow-x-auto border-t border-border-soft/60 py-2"
            aria-label="Jump to hour"
          >
            {bandHours.map((hour) => {
              const isNow = isTodayDay && hour === nowHour;
              return (
                <a
                  key={hour}
                  href={`#band-${hour}`}
                  className={cn(
                    "relative inline-flex min-h-8 shrink-0 items-center gap-1 rounded-[2px] px-1.5 font-mono text-[0.75rem] tabular-nums transition-colors before:absolute before:-inset-x-1 before:-inset-y-1.5 before:content-['']",
                    isNow
                      ? "text-signal hover:bg-signal-soft"
                      : "text-muted-foreground hover:bg-surface-1/70 hover:text-foreground",
                  )}
                >
                  {isNow && <span className="size-1 rounded-full bg-signal" />}
                  {String(hour).padStart(2, "0")}:00
                </a>
              );
            })}
          </nav>
        )}
      </div>
    </div>
  );
}

export function AiringDayStripSkeleton() {
  return (
    <div className="sticky top-14 z-40 -mx-4 bg-background/85 backdrop-blur-2xl sm:-mx-7 lg:-mx-10">
      <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-7 lg:px-10">
        <div className="flex items-end gap-1">
          {/* Same cell metrics as the real strip (min-w, flex-1, padding) so the
              swap does not shift the timeline underneath the sticky rail. */}
          {Array.from({ length: 7 }).map((_, index) => (
            <div
              key={index}
              className="flex min-w-[4rem] flex-1 flex-col items-center gap-0.5 px-2 pb-2.5 pt-3 sm:min-w-0"
            >
              <div className="shimmer h-3 w-8 rounded-[2px]" />
              <div className="shimmer h-6 w-8 rounded-[2px] sm:h-7" />
              <div className="shimmer h-2.5 w-7 rounded-[2px]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
