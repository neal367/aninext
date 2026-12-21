"use client";

import { useSyncExternalStore } from "react";

import { normalizeOffset, shiftEpochSecondsToOffset } from "@/lib/date";
import { getDateTimeFormat } from "@/lib/intl-formatters";
import { resolveClientOffsetMinutes } from "@/lib/timezone-cookie";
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

const subscribeToTimezone = () => () => {};

let cachedClientOffset: number | undefined;
let resolvedClientOffset = false;

/**
 * One browser timezone snapshot shared by every LocalTime on the page. The
 * offset only changes if the device zone changes mid-session, so there is no
 * event to subscribe to; reading it lazily keeps the server module free of
 * browser-only clock access.
 */
function getClientOffset(): number | undefined {
  if (!resolvedClientOffset) {
    resolvedClientOffset = true;
    cachedClientOffset = normalizeOffset(resolveClientOffsetMinutes());
  }
  return cachedClientOffset;
}

// Server and hydration renders must match the deterministic placeholder.
function getServerOffset(): undefined {
  return undefined;
}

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

function PlaceholderTime({
  timestamp,
  format,
  className,
}: {
  timestamp: number;
  format: Format;
  className?: string | undefined;
}) {
  return (
    <TimeElement timestamp={timestamp} format={format} className={className}>
      {/* Match the real label's width per format so the hydration swap does
          not shift neighbouring metadata. */}
      {format === "date-time" ? "-- ---, --:--" : "--:--"}
    </TimeElement>
  );
}

function BrowserLocalTime({
  timestamp,
  format,
  className,
}: {
  timestamp: number;
  format: Format;
  className?: string | undefined;
}) {
  // The local timezone and live clock do not exist on the server. The shared
  // external-store snapshot renders the server placeholder during SSR and
  // hydration, then resolves the real browser time in one post-hydration
  // update — no per-instance Suspense boundary or browser() suspension.
  const offset = useSyncExternalStore(subscribeToTimezone, getClientOffset, getServerOffset);
  if (offset === undefined) {
    return <PlaceholderTime timestamp={timestamp} format={format} className={className} />;
  }
  return (
    <TimeElement
      timestamp={timestamp}
      format={format}
      offsetMinutes={offset}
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
    // on both server and client, so render it inline without touching the
    // browser timezone snapshot.
    return (
      <TimeElement
        timestamp={timestamp}
        format={format}
        offsetMinutes={offset}
        className={className}
      />
    );
  }
  return <BrowserLocalTime timestamp={timestamp} format={format} className={className} />;
}
