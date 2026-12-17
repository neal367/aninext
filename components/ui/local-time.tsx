"use client";

import { Suspense, use } from "react";
import { browser } from "react-dom";

import { normalizeOffset, shiftEpochSecondsToOffset } from "@/lib/date";
import { getDateTimeFormat } from "@/lib/intl-formatters";
import { cn } from "@/lib/utils";

type Format = "time" | "date-time";

const TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  hourCycle: "h23",
};

const DATE_TIME_OPTIONS: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  hourCycle: "h23",
};

function formatLabel(timestamp: number, format: Format, offsetMinutes?: number): string {
  const options = format === "time" ? TIME_OPTIONS : DATE_TIME_OPTIONS;
  const offset = normalizeOffset(offsetMinutes);
  if (offset !== undefined) {
    // Wall-clock in the offset's timezone: shift the instant so the offset
    // becomes UTC, then format as UTC.
    return getDateTimeFormat(`${format}:utc`, "en-US", options, "UTC").format(
      shiftEpochSecondsToOffset(timestamp, offset),
    );
  }
  return getDateTimeFormat(`${format}:local`, "en-US", options).format(new Date(timestamp * 1000));
}

function TimeElement({
  timestamp,
  format,
  offsetMinutes,
  className,
  children,
}: {
  timestamp: number;
  format: Format;
  offsetMinutes?: number | undefined;
  className?: string | undefined;
  children?: React.ReactNode;
}) {
  return (
    <time dateTime={new Date(timestamp * 1000).toISOString()} className={cn(className)}>
      {children ?? formatLabel(timestamp, format, offsetMinutes)}
    </time>
  );
}

function BrowserTime({
  timestamp,
  format,
  className,
}: {
  timestamp: number;
  format: Format;
  className?: string | undefined;
}) {
  // The local timezone and live clock do not exist on the server. Suspending
  // during server rendering keeps the shell deterministic and lets the browser
  // paint the real time on its first render — no Effect, no post-hydration
  // state update.
  use(browser("Timestamps are formatted in the visitor's timezone."));

  return (
    <TimeElement
      timestamp={timestamp}
      format={format}
      offsetMinutes={undefined}
      className={className}
    />
  );
}

export function LocalTime({
  timestamp,
  format = "time",
  offsetMinutes,
  className,
}: {
  timestamp: number;
  format?: Format | undefined;
  offsetMinutes?: number | undefined;
  className?: string | undefined;
}) {
  "use memo";
  const offset = normalizeOffset(offsetMinutes);
  if (offset !== undefined) {
    // A known offset (the tz_offset cookie) makes the wall-clock deterministic
    // on both server and client, so render it inline. The previous browser-only
    // path suspended to a "--:--" placeholder and swapped it after hydration,
    // flashing and shifting the airing rows on every repeat visit.
    return (
      <TimeElement
        timestamp={timestamp}
        format={format}
        offsetMinutes={offset}
        className={className}
      />
    );
  }
  return (
    <Suspense
      fallback={
        <TimeElement timestamp={timestamp} format={format} className={className}>
          {/* Match the real label's width per format so the hydration swap does
              not shift neighbouring metadata. */}
          {format === "date-time" ? "-- ---, --:--" : "--:--"}
        </TimeElement>
      }
    >
      <BrowserTime timestamp={timestamp} format={format} className={className} />
    </Suspense>
  );
}
