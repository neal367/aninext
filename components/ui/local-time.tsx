"use client";

import { Suspense, use } from "react";
import { browser } from "react-dom";

import { normalizeOffset, shiftEpochSecondsToOffset } from "@/lib/date";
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

// Formatter construction costs ~50x a format() call (measured), and this file
// renders once per timestamp in the airing guide. The key space is the four
// combinations below, so the cache is bounded.
const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(
  key: string,
  options: Intl.DateTimeFormatOptions,
  timeZone?: string,
): Intl.DateTimeFormat {
  let formatter = formatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(
      "en-US",
      timeZone === undefined ? options : { ...options, timeZone },
    );
    formatterCache.set(key, formatter);
  }
  return formatter;
}

function formatLabel(timestamp: number, format: Format, offsetMinutes?: number): string {
  const options = format === "time" ? TIME_OPTIONS : DATE_TIME_OPTIONS;
  const offset = normalizeOffset(offsetMinutes);
  if (offset !== undefined) {
    // Wall-clock in the offset's timezone: shift the instant so the offset
    // becomes UTC, then format as UTC.
    return getFormatter(`${format}:utc`, options, "UTC").format(
      shiftEpochSecondsToOffset(timestamp, offset),
    );
  }
  return getFormatter(`${format}:local`, options).format(new Date(timestamp * 1000));
}

function BrowserTime({
  timestamp,
  format,
  offsetMinutes,
  className,
}: {
  timestamp: number;
  format: Format;
  offsetMinutes?: number | undefined;
  className?: string | undefined;
}) {
  // The value depends on the visitor's timezone and on a live clock, neither of
  // which exists on the server. Suspending during server rendering keeps the
  // shell deterministic and lets the browser paint the real time on its first
  // render — no Effect, no post-hydration state update.
  use(browser("Timestamps are formatted in the visitor's timezone."));

  return (
    <time dateTime={new Date(timestamp * 1000).toISOString()} className={cn(className)}>
      {formatLabel(timestamp, format, offsetMinutes)}
    </time>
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
  return (
    <Suspense fallback={<time className={cn(className)}>--:--</time>}>
      <BrowserTime
        timestamp={timestamp}
        format={format}
        offsetMinutes={offsetMinutes}
        className={className}
      />
    </Suspense>
  );
}
