"use client";

import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Suspense, use } from "react";
import { browser } from "react-dom";

/**
 * Analytics and Speed Insights read route params internally. Deferring the
 * whole subtree to the browser keeps that read out of the static-shell
 * prerender, where a dynamic route's params are still unknown. The fallback
 * renders nothing.
 */
export function SiteAnalytics() {
  return (
    <Suspense fallback={null}>
      <DeferredAnalytics />
    </Suspense>
  );
}

function DeferredAnalytics() {
  use(browser("Analytics runs in the browser."));
  // Dev requests are not useful Hobby data points; keep the scripts out of
  // development entirely and sample Speed Insights in production.
  if (process.env.NODE_ENV !== "production") return null;
  return (
    <>
      <Analytics />
      <SpeedInsights sampleRate={0.1} />
    </>
  );
}
