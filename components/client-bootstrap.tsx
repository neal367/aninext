"use client";

import { useEffect } from "react";

import { ImageIntentPreloader } from "./image-intent-preloader";
import { ScrollRestoration } from "./scroll-restoration";

const TZ_COOKIE = "tz_offset";
const TZ_COOKIE_MAX_AGE_SECONDS = 31_536_000; // one year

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
 * The other two browser-only jobs have their own modules so they can be tested
 * and changed independently: ScrollRestoration handles back/forward offsets,
 * and ImageIntentPreloader warms the next route's hero artwork.
 */
export function ClientBootstrap() {
  useEffect(() => {
    // getTimezoneOffset() reports minutes *behind* UTC; the app stores minutes
    // east of it, which is the sign convention every reader expects.
    const offsetMinutes = -new Date().getTimezoneOffset();
    document.cookie = `${TZ_COOKIE}=${offsetMinutes}; path=/; max-age=${TZ_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
  }, []);

  return (
    <>
      <ScrollRestoration />
      <ImageIntentPreloader />
    </>
  );
}
