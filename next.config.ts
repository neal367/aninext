import { withPrecompile } from "@ark/aot/turbopack";

import { contentSecurityPolicy } from "./lib/content-security-policy";

import type { NextConfig } from "next";

// CDN policies mirror the cacheLife refresh windows below: short enough that
// volatile pages turn over within the hour or day, with long
// stale-while-revalidate tails so Vercel keeps serving the last good shell
// while it refreshes in the background or while AniList is unavailable.
// These headers cache only the static PPR shell: per-request dynamic holes
// (including the season resolved from the visitor's tz_offset cookie) are
// rendered by the function for each request, never shared through the CDN.
const CDN_HOME_CACHE = "public, max-age=0, s-maxage=3600, stale-while-revalidate=2592000";
const CDN_DETAIL_CACHE = "public, max-age=0, s-maxage=21600, stale-while-revalidate=7776000";
const CDN_CALENDAR_CACHE = "public, max-age=0, s-maxage=1800, stale-while-revalidate=2592000";
const CDN_STATIC_CACHE = "public, max-age=0, s-maxage=86400, stale-while-revalidate=7776000";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  typedRoutes: true,
  poweredByHeader: false,
  // reactStrictMode is the App Router default since 13.5.1, opt-in only for
  // `pages`; keeping the key here implied a knob that does nothing.
  reactCompiler: {
    compilationMode: "annotation",
  },
  images: {
    // Artwork is served directly by AniList's CDN. Keeping Next.js image
    // optimization off avoids Vercel image transformations/optimizer usage on
    // Hobby; the app picks the right AniList size tier at the call site instead.
    unoptimized: true,
  },
  turbopack: {
    rules: {
      "*.ts": { loaders: ["@ark/aot/turbopack"] },
      "*.tsx": { loaders: ["@ark/aot/turbopack"] },
      "*.{js,mjs}": {
        condition: { content: /arktype/ },
        loaders: ["@ark/aot/turbopack"],
      },
    },
    resolveAlias: {
      arktype: "arktype/runtime",
      "arktype/codecs": "arktype/runtime",
      "arktype/config": "arktype/runtime",
      "arktype/errors": "arktype/runtime",
      "arktype/mutatesInput": "arktype/runtime",
      "arktype/schema/runtime": "@ark/aot/turbopack/runtime",
    },
  },
  cacheLife: {
    // Balance freshness against long-lived delivery under the degraded AniList
    // budget (30 req/min). `revalidate` keeps volatile reads turning over
    // quickly (background refresh, stale served instantly), while `expire`
    // stays long so an outage or traffic flood keeps serving the last good
    // payload from Vercel Runtime Cache instead of falling back to error
    // panels. `stale` is the client-side router cache window: short enough
    // that a new navigation revalidates current data, never below the 30s
    // prerender floor.
    trending: { stale: 300, revalidate: 1800, expire: 2592000 }, // 30m refresh, 30d fallback
    home: { stale: 300, revalidate: 3600, expire: 2592000 }, // 1h refresh, 30d fallback
    static: { stale: 3600, revalidate: 86400, expire: 7776000 }, // 1d refresh, 90d fallback
    airing: { stale: 300, revalidate: 1800, expire: 2592000 }, // 30m refresh, 30d fallback
    max: { stale: 86400, revalidate: 604800, expire: 7776000 }, // 7d refresh, 90d fallback
    // Detail pages are long-tail: refresh every 6h and keep serving the last
    // good payload for 90 days.
    detail: { stale: 900, revalidate: 21600, expire: 7776000 }, // 6h refresh, 90d fallback
  },
  experimental: {
    agentUpgrade: "security",
    useTypeScriptCli: true,
    useOffline: true,
    // CSS ships as one immutable file instead of ~159 KB inlined into every
    // HTML response (a piece of that is serialised again in the flight payload),
    // so repeat views and crawler hits stop paying for it.
    inlineCss: false,
    turbopackRustReactCompiler: true,
    // Dev-only: records per-request server timelines (compilation, data
    // fetching, render) in the Next.js DevTools overlay. No production impact.
    requestInsights: true,
  },
  async redirects() {
    // Public collection URLs (`/anime/trending`, …) are real static routes now.
    // The nested `/anime/collections/[collection]` files remain as redirect
    // targets only for old/direct hits so the implementation route is not
    // indexable, and avoiding a rewrite keeps client prefetching working
    // (Partial Prefetching resolves the route segment from the filesystem tree).
    return [
      { source: "/anime", destination: "/anime/trending", permanent: true },
      { source: "/manga", destination: "/manga/trending", permanent: true },
      {
        source: "/anime/collections/:collection",
        destination: "/anime/:collection",
        permanent: true,
      },
      {
        source: "/manga/collections/:collection",
        destination: "/manga/:collection",
        permanent: true,
      },
    ];
  },

  async headers() {
    // Each rule below matches its route's own cacheLife refresh window so the
    // CDN shell turns over with the data while the long stale-while-revalidate
    // tails cover background refreshes and outages.
    // (/airing is absent on purpose: its day comes from the tz_offset cookie.)
    return [
      {
        source: "/",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: CDN_HOME_CACHE,
          },
        ],
      },
      {
        source: "/anime/:collection(trending|popular|top100|upcoming|alltimepopular|seasonal)",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: CDN_HOME_CACHE,
          },
        ],
      },
      {
        source: "/manga/:collection(trending|popular|top100|upcoming|newest)",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: CDN_HOME_CACHE,
          },
        ],
      },
      {
        source: "/anime/:id(\\d+)",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: CDN_DETAIL_CACHE,
          },
        ],
      },
      {
        source: "/manga/:id(\\d+)",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: CDN_DETAIL_CACHE,
          },
        ],
      },
      {
        // Covers slugged detail URLs (/anime/21/one-piece) and the id-based
        // subpages (/anime/21/cast); both use detail cache lifetimes.
        source: "/anime/:id(\\d+)/:slug",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: CDN_DETAIL_CACHE,
          },
        ],
      },
      {
        // Must follow the slug wildcard so it overrides the detail TTL.
        source: "/anime/:id(\\d+)/calendar.ics",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: CDN_CALENDAR_CACHE,
          },
        ],
      },
      {
        source: "/manga/:id(\\d+)/:slug",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: CDN_DETAIL_CACHE,
          },
        ],
      },
      {
        source: "/(reviews|threads|activity|recommendations|rankings)",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: CDN_HOME_CACHE,
          },
        ],
      },
      {
        source: "/thread/:id(\\d+)",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: CDN_HOME_CACHE,
          },
        ],
      },
      {
        source: "/review/:id(\\d+)",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: CDN_DETAIL_CACHE,
          },
        ],
      },
      {
        source: "/search",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: CDN_STATIC_CACHE,
          },
        ],
      },
      {
        source: "/user/:name",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: CDN_DETAIL_CACHE,
          },
        ],
      },
      {
        source: "/user/:name/:tab(activity|favourites)",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: CDN_DETAIL_CACHE,
          },
        ],
      },
      {
        source: "/(genre|year|decade|format|source|country|tag)/:slug",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: CDN_STATIC_CACHE,
          },
        ],
      },
      {
        source: "/(character|staff|studio)/:id(\\d+)",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: CDN_DETAIL_CACHE,
          },
        ],
      },
      {
        source: "/(character|staff|studio)/:id(\\d+)/:slug",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: CDN_DETAIL_CACHE,
          },
        ],
      },
      {
        source: "/(character|staff|studio)/top",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: CDN_HOME_CACHE,
          },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // HSTS is only meaningful on Vercel's HTTPS deployment (self-hosted
          // proxies should own it). Emitting it from a local production build
          // over plain http://127.0.0.1 makes Chromium upgrade client prefetches
          // to https and fail with ERR_SSL_PROTOCOL_ERROR during smoke tests.
          ...(process.env.NODE_ENV === "production" && process.env["VERCEL"] === "1"
            ? [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=63072000; includeSubDomains; preload",
                },
              ]
            : []),
          // The directive list and the development/production split live in
          // lib/content-security-policy.ts so the CSP contract is testable.
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy(
              process.env.NODE_ENV !== "production",
              process.env.NODE_ENV === "production" && process.env["VERCEL"] === "1",
            ),
          },
        ],
      },
    ];
  },
};

export default withPrecompile(nextConfig);
