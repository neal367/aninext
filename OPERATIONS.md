# Operations — edge limits, alerts, and production checks

AniNext is read-only and has one expensive dependency: AniList's GraphQL API,
currently degraded to **30 requests/minute**. Every cache miss spends that
budget for all visitors. The in-code protections (remote cache, paced
scheduler, low-priority search queue, stale/circuit fallbacks) live in
`lib/anilist.ts` and `lib/anilist-admission.ts`. This file covers the parts
that live outside the repo: Vercel Firewall rules, log alerts, and the
production-cache invariants worth knowing before changing caching.

## 1. Edge rate limit (Vercel Firewall)

Unique search terms, filter combinations and other cold URLs miss the remote
cache and spend the shared AniList budget. BotID protects the three Server
Actions (POST); page GETs need an edge rule. `vercel.json` firewall rules in
Vercel only support `deny`/`challenge`, not `rate_limit`, so create the rate
limit in the project dashboard (or through the Vercel API/CLI).

Add a Custom Rule under Vercel → Project → Firewall → Configure → + New Rule:

1. Name: `Rate limit cache-busting reads`
2. If: `Request Path` `Starts with` `/search`
   Add OR conditions for the browse and landing prefixes you want covered:
   `/anime/`, `/manga/`, `/genre/`, `/tag/`, `/year/`, `/decade/`, `/format/`,
   `/source/`, `/country/`, `/rankings`, `/recommendations`.
3. Then: `Rate Limit` — Fixed Window, 60 s, about 120 requests per IP, action
   `429` (or `Log` first for a few minutes to confirm real traffic stays well
   below it). A person browsing never comes close; a client forcing cache
   misses does.
4. Save → Review Changes → Publish. Firewall rules apply immediately; no
   redeploy is needed.

Notes:

- Firewall rate-limit counters are tracked per region, so one client spread
  across regions can exceed the limit in aggregate.
- Search reads are also on the low-priority AniList queue, which keeps them
  out of the 20% page-read reserve. The edge rule is what stops a client from
  exhausting the budget before the queue can help.
- On a non-Vercel host, put the equivalent limit in front of `/search` and the
  collection routes in your proxy or CDN.

## 2. Alerts

Server errors and AniList pressure are one `[metric]` JSON line per event
(`lib/metrics.ts`). Wire these through Vercel Observability log alerts/log
drains or your own collector:

| Event                    | Level | Suggested alert                                                                                                            |
| ------------------------ | ----- | -------------------------------------------------------------------------------------------------------------------------- |
| `anilist.circuit_open`   | error | Any occurrence — origin is failing repeatedly.                                                                             |
| `anilist.rate_limited`   | warn  | Repeated occurrences (e.g. > 5 in 5 min) — origin budget is being overspent or traffic is hostile.                         |
| `anilist.request_failed` | warn  | Spike or sustained rate — upstream outage or timeouts.                                                                     |
| `request.error`          | error | Any spike. Set `ERROR_REPORT_URL` (and `ERROR_REPORT_TOKEN`) to also POST the payload to a collector.                      |
| `anilist.origin.summary` | info  | Dashboards only. Watch `requests` (keep under the 30/min ceiling), `failures`, `timeouts`, `quotaBlocked`, `circuitOpens`. |

Recommended uptime checks: `/` (renders even when AniList is down) and a cold
detail page such as `/anime/21` to notice origin starvation.

## 3. Cache and PPR invariants

- The public `Vercel-CDN-Cache-Control` headers in `next.config.ts` cache the
  **static PPR shell**. Dynamic holes — including the season resolved from the
  visitor's `tz_offset` cookie on `/` and `/anime/seasonal` — are rendered by
  the function per request, so one visitor's calendar season is never cached
  for another. Do not move a cookie read out of its Suspense boundary; that
  would make it part of the shell.
- `"use cache: remote"` entries use the named `cacheLife` profiles in
  `next.config.ts` (days to months of expiry) so an AniList outage serves the
  last good payload. Errors render as `SourceErrorPanel` values and are never
  cached.
- Next 16.5 carries remote-cache entries across deploys only while the cached
  function and its dependencies are unchanged. A query-layer deploy starts
  cold against the 30/min origin budget; keep large query refactors and
  traffic spikes apart when possible.
- The `X-RateLimit-Reset` header only appears on AniList `429` responses.
  Normal `200`s carry Limit and Remaining only; `noteQuotaHeaders` therefore
  holds a local 60 s window and starts a new one when Remaining rises.

## 4. Production verification

```bash
bun run verify                 # offline: types, lint, ArkType, layers, unit tests, format
bun run build                   # requires network once (build-time shells)
bun run verify:build            # build log + shell checks
bun run e2e:smoke               # Playwright: hydration, navigation, palette, drawer, CDN headers
bun run audit:a11y              # axe WCAG audit across desktop + mobile routes
SMOKE_BASE_URL=https://ani-next.vercel.app bun run e2e:smoke   # check a deployment instead of a local build
```

The browser scripts need a recent production build and Playwright Chromium.
`bunx playwright install --with-deps chromium` installs both Chromium and its
system libraries. They read live AniList data at runtime, so an upstream outage
or a throttled shared runner IP can make them fail independently of the app; the
JSON `[metric]` lines in the local server log show which side failed. That is
why they live in the scheduled `.github/workflows/browser.yml` workflow
(nightly plus manual dispatch) rather than gating every pull request. Push/PR
CI (`.github/workflows/ci.yml`) runs `verify`, the production build and
`verify:build`; the build degrades through AniList failures instead of failing,
so an upstream outage does not block merges.
