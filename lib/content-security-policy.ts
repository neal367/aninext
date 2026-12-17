/**
 * The app's static Content-Security-Policy.
 *
 * Kept out of `next.config.ts` so the development/production split is testable.
 * Development needs `'unsafe-eval'` because React's dev build reconstructs
 * callstacks with `eval()`, and Vercel Analytics serves its debug script from
 * `va.vercel-scripts.com`. Production allows neither.
 *
 * Deliberately not the nonce-based strict policy from the Next docs: a
 * per-request nonce forces dynamic rendering, which would undo every
 * `'use cache'` decision in this app. This is the static equivalent, with the
 * allow-list read off the served HTML rather than guessed:
 *   scripts  — same-origin chunks, plus the flight payload (inline).
 *   styles   — same-origin CSS file, plus React's inline style attrs.
 *   images   — AniList covers/banners, YouTube poster frames, and the favicon
 *              service used for streaming links.
 *   frames   — the trailer embed; it plays through youtube-nocookie.
 *   connect  — this origin plus Vercel's vitals endpoint. AniList is called
 *              only from the server, so the browser never needs its origin.
 */
export function contentSecurityPolicy(
  development: boolean,
  upgradeInsecureRequests: boolean = !development,
): string {
  const scriptSrc = development
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://va.vercel-scripts.com"
    : "script-src 'self' 'unsafe-inline'";
  const connectSrc = development
    ? "connect-src 'self' https://vitals.vercel-insights.com https://va.vercel-scripts.com"
    : "connect-src 'self' https://vitals.vercel-insights.com";

  return [
    "default-src 'self'",
    // The RSC flight payload is inline, so 'unsafe-inline' is required for
    // scripts until a nonce is affordable. Next's experimental SRI hashes
    // external chunks but not that inline payload, so it cannot replace this
    // without forcing dynamic rendering.
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    // Images. Covers and banners come from AniList, trailer posters from
    // YouTube, and the streaming favicon service redirects to
    // t1/t2/t3.gstatic.com. Streaming *thumbnails* are the reason this is not a
    // fixed allow-list: AniList reports whatever host the provider uses
    // (crunchyroll, hidive, ...), they render through next/image with
    // images.unoptimized, and the browser fetches them directly — so the host
    // is not knowable ahead of time and a pinned list silently blocks them.
    "img-src 'self' data: https:",
    "font-src 'self' data:",
    "frame-src https://www.youtube-nocookie.com",
    connectSrc,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    // A local server (dev or local production smoke) speaks HTTP; forcing an
    // HTTPS upgrade there makes browser prefetches fail with
    // ERR_SSL_PROTOCOL_ERROR. Vercel production keeps the upgrade.
    ...(upgradeInsecureRequests ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}
