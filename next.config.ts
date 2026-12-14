import { withPrecompile } from "@ark/aot/turbopack";

import type { NextConfig } from "next";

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
    // AniList artwork is immutable and CDN-cached. Optimizing it through
    // Next.js cuts the hero banner and cover payloads substantially; streaming
    // thumbnails and favicons opt out with `unoptimized` because their hosts
    // are provider-dependent.
    remotePatterns: [{ protocol: "https", hostname: "s4.anilist.co" }],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2_678_400,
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
    // Degraded upstream (30 req/min): serve stale instantly, refresh in
    // background. Wider revalidate/expire windows avoid blocking misses while
    // background refresh keeps data fresh. Restore tighter windows when full
    // rate limit returns.
    // Revalidate windows doubled: the stale window still serves instantly, so
    // visitors see the same thing while origin calls per day halve.
    trending: { stale: 300, revalidate: 3600, expire: 7200 },
    home: { stale: 300, revalidate: 3600, expire: 86400 },
    static: { stale: 3600, revalidate: 43200, expire: 604800 },
    airing: { stale: 300, revalidate: 3600, expire: 7200 },
    max: { stale: 86400, revalidate: 604800, expire: 1209600 },
    // Detail pages are long-tail: most are read by crawlers a handful of times
    // a day, so keep them cached for a week and revalidate every 6 hours
    // instead of dropping the entry after 24h and re-fetching from AniList.
    // `stale` is the client-side cache window for this entry. A reader who
    // moves between titles reuses the segment for half an hour instead of
    // re-requesting it; the data itself is still only revalidated every 6h.
    detail: { stale: 1800, revalidate: 21600, expire: 604800 },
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
  async headers() {
    // A page cannot be fresher than the data behind it: the collections
    // revalidate hourly and detail pages every six hours, so a CDN entry that
    // expires after ten minutes only sends a request back to the function for
    // content that is still current. Each rule below matches its route's own
    // cacheLife window instead.
    // (/airing is absent on purpose: its day comes from the tz_offset cookie.)
    return [
      {
        source: "/",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/anime/:collection(trending|popular|top100|upcoming|alltimepopular|seasonal)",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/anime/:id(\\d+)",
        headers: [
          {
            key: "Vercel-CDN-Cache-Control",
            value: "public, max-age=0, s-maxage=21600, stale-while-revalidate=604800",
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
          ...(process.env.NODE_ENV === "production"
            ? [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=63072000; includeSubDomains; preload",
                },
              ]
            : []),
          // Deliberately not the nonce-based strict policy from the Next docs:
          // a per-request nonce forces dynamic rendering, which would undo every
          // 'use cache' decision in this app. This is the static equivalent, with
          // the allow-list read off the served HTML rather than guessed:
          //   scripts  — same-origin chunks, plus the flight payload (inline).
          //   styles   — same-origin CSS file, plus React's inline style attrs.
          //   images   — AniList covers/banners, YouTube poster frames, and the
          //              favicon service used for streaming links.
          //   frames   — the trailer embed; it plays through youtube-nocookie.
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              // The RSC flight payload is inline, so 'unsafe-inline' is required
              // for scripts until a nonce is affordable. Next's experimental SRI
              // hashes external chunks but not that inline payload, so it cannot
              // replace this without forcing dynamic rendering.
              "script-src 'self' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline'",
              // Images. Covers and banners come from AniList, trailer posters
              // from YouTube, and the streaming favicon service redirects to
              // t1/t2/t3.gstatic.com. Streaming *thumbnails* are the reason this
              // is not a fixed allow-list: AniList reports whatever host the
              // provider uses (crunchyroll, hidive, ...), they render through
              // next/image with images.unoptimized, and the browser fetches them
              // directly — so the host is not knowable ahead of time and a pinned
              // list silently blocks them.
              "img-src 'self' data: https:",
              "font-src 'self' data:",
              "frame-src https://www.youtube-nocookie.com",
              "connect-src 'self' https://graphql.anilist.co https://vitals.vercel-insights.com",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "frame-ancestors 'none'",
              "upgrade-insecure-requests",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default withPrecompile(nextConfig);
