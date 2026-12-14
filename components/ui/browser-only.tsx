"use client";

import { Suspense, use } from "react";
import { browser } from "react-dom";

import { cn } from "@/lib/utils";

import type { ReactNode } from "react";

/**
 * Renders a time-dependent value only in the browser.
 *
 * "In 2h 14m", "Live", "Started 12m ago" all change with the wall clock. A
 * server render can only produce a stale snapshot of them, and because the
 * server and the hydration pass read the clock at different instants, an
 * episode crossing a phase boundary in between made the two renders disagree —
 * a hydration mismatch that showed up intermittently, exactly where you would
 * least want one (the live airing guide).
 *
 * `browser()` is React's own primitive for this: the server leaves the Suspense
 * fallback in place and marks the subtree to be filled in on the client. So the
 * server commits markup that cannot disagree, the client fills in the real
 * value, and no time-derived text is ever rendered twice from two clocks.
 *
 * `fallback` should be a neutral placeholder — it is real, visible copy in the
 * prerendered HTML.
 */
export function BrowserOnly({
  children,
  fallback = null,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  return (
    <Suspense fallback={fallback}>
      <Deferred>{children}</Deferred>
    </Suspense>
  );
}

function Deferred({ children }: { children: ReactNode }) {
  use(browser("This value depends on the current time and is rendered in the browser."));
  return <>{children}</>;
}

/**
 * The phase label + countdown for an upcoming episode.
 *
 * Kept together so the whole time-dependent run is one browser-only subtree
 * rather than several, and so call sites stay a single element.
 */
