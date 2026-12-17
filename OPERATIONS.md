# Operations — edge limits, alerts, and production checks

AniNext is read-only and has one expensive dependency: AniList's GraphQL API,
currently degraded to **30 requests/minute**. Every cache miss spends that
budget for all visitors. The in-code protections (remote cache, paced
scheduler, low-priority search queue, stale/circuit fallbacks) live in
`lib/anilist.ts` and `lib/anilist-admission.ts`; the last-good fallback also
mirrors successful payloads to Vercel Runtime Cache
(`lib/anilist-shared-cache.ts`). This file covers the parts that live outside
the repo: Vercel Firewall rules, log alerts, and the production-cache
invariants worth knowing before changing caching.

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
   `/source/`, `/country/`, `/rankings`, `/recommendations`, `/airing/`, `/user/`,
   `/character/`, `/staff/`, `/studio/`, `/thread/`, `/review/`.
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
- Server Actions on Vercel fail closed if BotID verification throws: the action
  returns empty results and logs `read_action.verification_failed` instead of
  opening every POST to bots. Outside Vercel the guard still fails open for
  local development, so a self-hosted deployment must supply the equivalent
  proxy limit. The Firewall rule itself is not stored in this repository;
  verify it after creating a new Vercel project or preview class.

## 2. Alerts

Server errors and AniList pressure are one `[metric]` JSON line per event
(`lib/metrics.ts`). Wire these through Vercel Observability log alerts/log
drains or your own collector:

| Event                             | Level | Suggested alert                                                                                                            |
| --------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------- |
| `anilist.circuit_open`            | error | Any occurrence — origin is failing repeatedly.                                                                             |
| `anilist.rate_limited`            | warn  | Repeated occurrences (e.g. > 5 in 5 min) — origin budget is being overspent or traffic is hostile.                         |
| `anilist.request_failed`          | warn  | Spike or sustained rate — upstream outage or timeouts.                                                                     |
| `read_action.verification_failed` | warn  | BotID could not verify a Server Action on Vercel; actions failed closed. Check BotID routes before disabling the guard.    |
| `request.error`                   | error | Any spike. Set `ERROR_REPORT_URL` (and `ERROR_REPORT_TOKEN`) to also POST the payload to a collector.                      |
| `anilist.origin.summary`          | info  | Dashboards only. Watch `requests` (keep under the 30/min ceiling), `failures`, `timeouts`, `quotaBlocked`, `circuitOpens`. |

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
  `next.config.ts`. Refresh windows stay short for fresh data (30 min for
  trending/airing, 1 h for home, 6 h for detail, 1 day for static) while
  `expire` stays weeks to months and the CDN headers keep long
  `stale-while-revalidate` tails, so an AniList outage serves the last good
  payload. Errors render as `SourceErrorPanel` values and are never cached.
- Transient AniList failures (network/timeout, outage, rate limit, busy,
  circuit open) also fall back to the raw last-good payload kept for 24 hours in
  Vercel Runtime Cache (`getCache` from `@vercel/functions`). This gives a cold
  instance or a new deploy a copy when the process-local map is empty; it is
  disabled outside Vercel, where the process map is the only fallback. Writes
  over the Runtime Cache 2 MB item limit or any Runtime Cache error are ignored
  so they never break the live response. GraphQL errors and 404 responses are
  never hidden by fallback data. Runtime Cache reads/writes are billed by
  Vercel, so watch usage if origin-miss volume grows.
- Next 16.5 carries remote-cache entries across deploys only while the cached
  function and its dependencies are unchanged. A query-layer deploy starts
  cold against the 30/min origin budget; keep large query refactors and
  traffic spikes apart when possible.
- The `X-RateLimit-Reset` header only appears on AniList `429` responses.
  Normal `200`s carry Limit and Remaining only; `noteQuotaHeaders` therefore
  holds a local 60 s window and starts a new one when Remaining rises.
- The 30/min scheduler and token bucket in `lib/anilist.ts` are process-local.
  Vercel can run several function instances, and simultaneous cold misses can
  spend several process budgets at once even though the shared remote cache
  and last-good mirror keep repeat traffic off the origin. There is no atomic
  cross-instance store in this deployment; the section 1 edge rule and the
  shared cache are what bound that exposure. Watch for repeated
  `anilist.rate_limited` events after traffic spikes or query-layer deploys.

## 4. Production verification

```bash
bun run verify                 # offline: types, lint, ArkType, layers, unit tests, format
bun run check:graphql          # opt-in live check: every query against AniList's schema
bun run build                   # requires network once (build-time shells)
bun run verify:build            # build log + shell checks
bun run e2e:smoke               # Playwright suites: hydration, navigation, scroll, images, palette, drawer, CDN headers
bun run audit:a11y              # Playwright + axe WCAG audit across desktop + mobile projects
SMOKE_BASE_URL=https://ani-next.vercel.app bun run e2e:smoke   # check a deployment instead of a local build
```

The browser scripts need a recent production build and Playwright Chromium.
`bunx playwright install --with-deps chromium` installs both Chromium and its
system libraries. Local smoke runs start a small fake AniList endpoint
(`scripts/fake-anilist.ts`), pass it through `ANILIST_ENDPOINT`, and supply
fixtures for collection cards, popular characters, airing days, browse
vocabulary, and the per-title calendar, so data-dependent checks are
deterministic and spend no origin quota. Other queries get a GraphQL error so
route shells exercise their normal fallback panels. The page shells themselves
come from the build, which still needs network once.

`SMOKE_BASE_URL=https://ani-next.vercel.app bun run e2e:smoke` checks a real
deployment and real AniList, so upstream slowness can skip data-dependent
checks. Any skip is listed and the run ends as `E2E smoke incomplete` instead
of plain OK; set `E2E_REQUIRE_LIVE_DATA=1` to make skips exit non-zero. The
browser scripts are local/manual checks today, not part of CI.

`.github/workflows/ci.yml` runs `verify`, the production build and
`verify:build`. `check-build-log` ignores only Next error blocks whose AniList
failure is transient (network, timeout, outage, rate limit, busy, circuit open);
a GraphQL error, any other error digest, a client-hook validation failure, or a
failed compilation still fails the gate. This keeps a transient upstream outage
from blocking merges while a broken query or build still fails.
