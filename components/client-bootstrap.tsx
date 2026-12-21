"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import {
  readCookieValue,
  resolveClientOffsetMinutes,
  shouldRefreshForTimezone,
  timezoneCookieNeedsSync,
  TZ_COOKIE,
  TZ_COOKIE_MAX_AGE_SECONDS,
} from "@/lib/timezone-cookie";

import { ImageIntentPreloader } from "./image-intent-preloader";
import { ScrollHeader } from "./scroll-header";
import { ScrollRestoration } from "./scroll-restoration";

/**
 * Browser-only root bootstrap, mounted once in the root layout.
 *
 * Publishes the visitor's UTC offset as a cookie. A Server Component cannot
 * know the timezone and cannot write a cookie mid-render (cookies().set is only
 * legal in a Server Function or Route Handler), so the offset is recorded as
 * soon as the first page hydrates. Every later request reads it back through
 * cookies() in the airing and seasonal routes, which keeps those pages on the
 * visitor's calendar day instead of the server's UTC one.
 *
 * On offset-sensitive routes a changed/missing cookie refreshes the server
 * tree once so those labels match the visitor's zone immediately instead of
 * showing UTC bands until the next navigation. Repeat visits with the same
 * offset skip the refresh.
 *
 * The other two browser-only jobs have their own modules so they can be tested
 * and changed independently: ScrollRestoration handles back/forward offsets,
 * and ImageIntentPreloader warms the next route's hero artwork.
 */
export function ClientBootstrap() {
  const router = useRouter();

  useEffect(() => {
    const now = new Date();
    // getTimezoneOffset() reports minutes *behind* UTC; the app stores minutes
    // east of it, which the sign convention every reader expects.
    const offsetMinutes = resolveClientOffsetMinutes(now);
    const previousCookie = readCookieValue(document.cookie, TZ_COOKIE);
    if (!timezoneCookieNeedsSync(previousCookie, offsetMinutes)) return;

    document.cookie = `${TZ_COOKIE}=${offsetMinutes}; path=/; max-age=${TZ_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;

    if (
      shouldRefreshForTimezone(window.location.pathname, {
        offsetMinutes,
        previousCookie,
        now,
      })
    ) {
      router.refresh();
    }
  }, [router]);

  return (
    <>
      <ScrollRestoration />
      <ScrollHeader />
      <ImageIntentPreloader />
    </>
  );
}
