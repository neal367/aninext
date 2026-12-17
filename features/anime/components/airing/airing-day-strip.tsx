import Link from "next/link";

import { ScrollActiveNav } from "@/components/ui/scroll-active-nav";
import { calendarDayToUtc } from "@/lib/date";
import { getDateTimeFormat } from "@/lib/intl-formatters";
import { cn } from "@/lib/utils";

import type { Route } from "next";

const WEEKDAY_OPTIONS: Intl.DateTimeFormatOptions = { weekday: "short" };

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
    <div className="header-offset sticky top-14 z-40 -mx-4 border-b border-border-soft/60 bg-background/90 backdrop-blur-2xl sm:-mx-7 lg:-mx-10">
      <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-7 lg:px-10">
        <ScrollActiveNav
          className="no-scrollbar flex items-stretch gap-1 overflow-x-auto py-2 max-sm:[mask-image:linear-gradient(to_right,black_90%,transparent)]"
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
                  "group relative flex min-w-[4.25rem] snap-start flex-col items-center gap-0.5 rounded-[2px] border px-2 pb-2 pt-2 transition-colors sm:min-w-0 sm:flex-1",
                  isSelected
                    ? "border-signal/40 bg-signal/[0.06] text-signal"
                    : "border-transparent text-muted-foreground hover:border-border-soft hover:bg-surface-1/70 hover:text-signal",
                )}
              >
                <span
                  className={cn(
                    "font-mono text-[0.6875rem] uppercase tracking-[0.16em]",
                    isToday ? "text-signal" : "opacity-65 group-hover:opacity-100",
                  )}
                >
                  {getDateTimeFormat("airing-weekday", "en-US", WEEKDAY_OPTIONS, "UTC").format(
                    date,
                  )}
                </span>
                <span
                  className={cn(
                    "font-serif text-2xl leading-none tabular-nums sm:text-[1.65rem]",
                    isSelected ? "text-signal" : "text-foreground",
                  )}
                >
                  {date.getUTCDate()}
                </span>
                <span
                  className={cn(
                    "font-mono text-[0.6875rem] uppercase tracking-[0.1em]",
                    isToday || isSelected ? "text-signal" : "text-muted-foreground",
                  )}
                >
                  {isToday ? "Today" : count > 0 ? `${count} eps` : "—"}
                </span>
              </Link>
            );
          })}
        </ScrollActiveNav>

        {bandHours.length > 0 && (
          <nav
            className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-border-soft/50 py-1.5"
            aria-label="Jump to hour"
          >
            {bandHours.map((hour) => {
              const isNow = isTodayDay && hour === nowHour;
              return (
                <a
                  key={hour}
                  href={`#band-${hour}`}
                  className={cn(
                    "relative inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-[2px] px-2 font-mono text-[0.75rem] tabular-nums transition-colors before:absolute before:-inset-x-0.5 before:-inset-y-1.5 before:content-['']",
                    isNow
                      ? "bg-signal/10 text-signal hover:bg-signal/15"
                      : "text-muted-foreground hover:bg-surface-1/70 hover:text-signal",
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
    <div className="header-offset sticky top-14 z-40 -mx-4 border-b border-border-soft/60 bg-background/90 backdrop-blur-2xl sm:-mx-7 lg:-mx-10">
      <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-7 lg:px-10">
        <div className="flex items-stretch gap-1 py-2">
          {/* Same cell metrics as the real strip (min-w, flex-1, padding) so the
              swap does not shift the timeline underneath the sticky rail. */}
          {Array.from({ length: 7 }).map((_, index) => (
            <div
              key={index}
              className="flex min-w-[4.25rem] flex-1 flex-col items-center gap-0.5 rounded-[2px] border border-transparent px-2 pb-2 pt-2 sm:min-w-0"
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
