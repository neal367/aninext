# AniNext — Production Architecture Plan

**Stack**: Next.js 16.5 (stable) — App Router, Cache Components, Instant Navigations · React 19 + Compiler · TypeScript · Tailwind CSS v4 · shadcn/ui · AniList GraphQL API

**Architecture target**: `next-beats` feature-sliced RSC pattern — pages compose, features own data, route props become plain values at the boundary.

> **Status**: this is the original build plan, kept as design rationale. Where it and the code disagree, the code is authoritative; `README.md` describes the current app and `bun run verify` / `bun run build` are the executable checks. This document was reconciled with the implementation on 2026-12-15.

**Scope**: The full consumer-facing site — homepage, six browse collections, anime detail, airing schedule. **Read-only.** No auth, no user accounts, no favorites, no watchlist, no mutations of any kind. Every Server Function in this document exists to _render a page of results_, never to write data. If personalization is added later, it's a new phase with its own design, not a deferred stub living in this one.

**Conscious MVP deferrals** (see §3.22): studio filtering (requires the `Studio.media` connection, not a direct `Media` filter arg). Multi-genre filtering (`genre_in`), tag filtering (`tag_in`), and global search were implemented after this plan was written. Each remaining deferred item has a stated migration path.

---

## 0. Architecture Reconciliation: next-beats Mapping

One domain folder, not one folder per page section:

| Concept                                                      | Feature Folder                                                                               |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Anime (list, detail, search, airing)                         | `features/anime/`                                                                            |
| Characters, Staff, Studios, Genres, Reviews, Recommendations | folded into `features/anime/` — they're all facets of one anime record, not separate domains |

Everything anime-related — queries, cache tags, types, components — lives under `features/anime/`. There is no `anime-actions.ts`: with no mutations in scope, there's nothing to put in it. The `'use server'` functions in the codebase (browse pagination, §3.8; command-palette search; entity-picker type-ahead) are colocated next to the components that call them, following the same pattern AniList-adjacent reference apps use for render-only Server Functions.

### 0.1 Pyramid layers

Dependencies point up the pyramid only; each layer may import the layers below it, never the reverse (`scripts/check-layers.ts` enforces this in CI):

```text
        app/                 apex — routes compose, own no domain logic
          ▲
    features/anime/        domain slices: components/{browse,detail,search,
          ▲                community,home,airing,people,user,shared} over
    components/ (root)     queries/ + lib/schemas/ + types/   (data layer)
          ▲                shared UI primitives (ui/)
    lib/                   foundation: AniList scheduler/admission/metrics, dates, typed routes
```

The data layer (`features/anime/queries`, `lib/schemas`, `types`) sits below the UI slice: it may import `lib/` and its own pure helpers, never components or routes. Public barrels (`anime-queries.ts`, `lib/anime-schemas.ts`, `types/anime.ts`) are the only sanctioned entry points from outside their folder.

---

## 1. Project-Wide Architecture

### 1.1 Folder Structure

```text
app/
  layout.tsx                        # Root layout: fonts, shell, BotID mount
  page.tsx                          # Homepage — composition only
  error.tsx                         # Route-level error UI
  not-found.tsx                     # Site-styled 404
  icon.tsx  manifest.ts  robots.ts  # Metadata routes
  sitemap.ts                        # Static: routes + capped anime/manga detail pages
  (browse)/
    (landing)/
      [facet]/[value]/page.tsx      # genre/country/format/source/year/decade/tag landings
    (community)/
      reviews/  review/[id]/        # review index + full review
      threads/  thread/[id]/        # forum index + thread detail
      activity/  recommendations/  rankings/
    (people)/
      character/top/  staff/top/  studio/top/   # most-favourited rankings
      character/[id]/[slug]/  staff/[id]/[slug]/  studio/[id]/[slug]/ # entity profiles (bare [id] also resolves)
    anime/
      trending/ popular/ top100/ upcoming/ alltimepopular/ seasonal/ page.tsx
                                       # canonical /anime/{collection} static route shells
      collections/[collection]/page.tsx  # legacy nested redirect target only
      [id]/
        page.tsx                    # /anime/[id] — detail page
        [slug]/page.tsx             # canonical /anime/[id]/[title-slug] + reserved subpages
        calendar.ics/route.ts       # /anime/[id]/calendar.ics — episode feed
        not-found.tsx
    manga/
      newest/ trending/ popular/ top100/ upcoming/ page.tsx
                                       # canonical /manga/{collection} static route shells
      collections/[collection]/page.tsx  # legacy nested redirect target only
      [id]/
        page.tsx  [slug]/page.tsx
        not-found.tsx
    airing/                         # page.tsx → redirect; [day]/page.tsx schedule
    search/page.tsx                 # /search — typed, filterable search
    user/[name]/                    # profile + [tab]/page.tsx (activity/favourites)

features/
  anime/
    anime-cache.ts                  # Pure cache tag builders (the invalidation contract)
    anime-queries.ts                # Barrel: re-exports ./queries/* behind 'server-only'
    anime-metadata.ts               # Detail metadata from the cached batch
    queries/                        # Data layer, one module per domain read-group
      shared.ts                     #   GraphQL fragments, readAniList helper, card trimming
      browse.ts                     #   Collections, entity catalogs, sitemap
      browse-landings.ts            #   Genre/country/format/source/year/decade landings
      browse-community.ts           #   Recommendations, season rankings, birthdays
      detail.ts                     #   Detail batches, cast, calendar, episodes
      detail-franchise.ts           #   Franchise graph + relation walk
      search.ts                     #   Global + advanced search
      community.ts                  #   Reviews, activity feed, forum threads
      home.ts  people.ts  user.ts  airing.ts
    lib/
      schemas/                      # ArkType validators, DAG: shared → media →
        shared.ts                   #   people/user → community → detail → browse/search
        media.ts  people.ts  user.ts  community.ts  detail.ts  browse.ts  search.ts
      filter-vocabulary.ts          # Value lists (formats, sources, sorts, lengths…)
      filter-core.ts                # The ONE parser/hasher over the vocabulary
      filter-options.ts             # Sidebar option lists derived from the vocabulary
      filter-constants.ts           # Filter UI view-model over filter-core
      filter-sections.ts            # Pure sidebar section builder + query narrowing
      parse-filters.ts              # Server-side adapter over filter-core
      browse-session.ts             # Persisted browse depth + scroll offset
      airing.ts                     # Day windows; delegates date math to lib/date
      anime-nodes.ts                # Null-edge compaction at the data boundary
      collection-config.ts          # Per-collection AniList variables + copy
      facets.ts                     # Facet vocabulary + canonical metadata for /[facet]/[value]
      media-subpages.ts             # Reserved cast/episodes/franchise/reviews parsing for slug routes
      user-tabs.ts                  # Profile tab vocabulary
      advanced-search.ts            # Search param parsing (type, query, filters, page)
      allow-read-action.ts          # BotID guard for read-only Server Actions
      genres.ts                     # Closed AniList genre vocabulary (pure data)
      landings.ts                   # Country/format/source/year/decade param validation
      ics.ts  json-ld.ts  safe-read.ts  studio.ts  tag.ts  season.ts  labels.ts
      media-helpers.ts  entity-format.ts  review-format.ts  user-activity.ts  user-profile.ts …
    types/                          # Domain types, DAG: media → people → user →
      media.ts  people.ts  user.ts #   community → browse; anime.ts is the barrel
      community.ts  browse.ts
    hooks/                          # use-filter-state/-actions, use-search-input, use-async-search,
                                    # use-pending-search, use-browse-restore, use-infinite-scroll, …
    components/                     # UI slice, grouped by domain subfolder
      browse/  detail/  search/  community/  home/  airing/  people/  user/  shared/

components/
  client-bootstrap.tsx              # tz_offset cookie writer + scroll reset on navigation
  site-header.tsx  site-footer.tsx  site-mobile-nav.tsx
  offline-banner.tsx
  ui/                               # shared primitives incl. crossfade.tsx, hover-prefetch-link.tsx,
                                    # browser-only.tsx, local-time.tsx, error-panel.tsx, source-error.tsx

lib/
  anilist.ts                        # GraphQL scheduler facade: dedup, retries, budget, background mirror
  anilist-runtime.ts                # Lazy process state, origin metrics helpers, circuit error, timing
  anilist-quota.ts                  # Rate-limit headers, adaptive limit, quota window, token bucket gate
  anilist-queue.ts                  # Priority queues, concurrency permits, pump timers
  anilist-circuit.ts                # Circuit breaker + retry/rate-limit failure handlers
  anilist-stale.ts                  # Process-local + Runtime Cache last-good fallback
  anilist-tracing.ts                # Optional OpenTelemetry spans for queue/attempt/stale phases
  anilist-admission.ts              # Pure admission policy: quota gates, token bucket, priority reserve
  anilist-metrics.ts                # Pure origin-metrics counters/window aggregation
  anilist-errors.ts                 # AniListError + kind union
  background.ts                     # waitUntil-backed best-effort background work
  metrics.ts                        # Structured one-line [metric] JSON emitter
  env.ts                            # ArkType-validated runtime env
  source-error.ts                   # Failure → renderable value (no React; leaf layer)
  date.ts                           # The ONLY calendar-day / UTC-offset arithmetic
  intl-formatters.ts                # Cached Intl.DateTimeFormat instances
  scroll-restore.ts                 # Scroll position storage + restore loop / intent binding
  scroll-events.ts                  # Shared rAF-throttled window scroll subscription
  layer-check.ts                    # Pure layer import rules (used by scripts/check-layers.ts)
  graphql-documents.ts              # Query document + template interpolation extractor
  header-visibility.ts  timezone-cookie.ts  platform-script.ts  view-transition-guard.ts
  slug.ts                           # Readable detail-URL slugs + reserved media segments
  collection-routes.ts              # Public collection ids shared by rewrites/headers/client chrome
  routes.ts                         # Typed link builders (animeHref, airingDayHref, ...)
  calendar-response.ts  content-security-policy.ts  page-params.ts
  utils.ts
  site.ts

scripts/
  check-layers.ts  check-build-log.ts  check-build-shell.ts
  local-server.ts  fake-anilist.ts  check-graphql-schema.ts  check-size.ts
e2e/
  fixtures.ts  smoke.spec.ts  smoke-checks.ts  a11y.spec.ts
playwright.config.ts
```

### 1.2 Global Configuration

```ts
// next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true, // required for "use cache: remote" / cacheTag / cacheLife and for Instant Navigations
  partialPrefetching: true, // shared per-route shell prefetching
  typedRoutes: true, // `Route` is generated from the route tree
  reactCompiler: { compilationMode: "annotation" }, // opt in per component with 'use memo'
  images: { unoptimized: true }, // artwork is served straight from AniList's CDN
};

export default nextConfig;
```

Both flags are **opt-in even in stable 16.5** — Next.js has said they'll become defaults in a future major version, but as of this release you still turn them on explicitly. Everything in this document assumes both are on; without them, `"use cache: remote"`/`cacheTag`/`cacheLife` aren't available and prefetching falls back to the pre-16.3 per-link behavior. The live config also sets `experimental.agentUpgrade`, `useTypeScriptCli`, `useOffline`, `inlineCss: false`, `turbopackRustReactCompiler`, a static CSP and per-route CDN headers; see `next.config.ts`. Since 16.5, `"use cache: remote"` keys are derived from the function and its dependencies instead of the deployment ID, so unrelated deploys reuse these AniList entries instead of re-spending the 30 req/min origin budget.

`cacheLife` profiles (named, referenced by string elsewhere):

```ts
// next.config.ts (cacheLife block)
cacheLife: {
  trending: { stale: 300,  revalidate: 1800,  expire: 2592000 }, // 30m refresh, 30d fallback
  home:     { stale: 300,  revalidate: 3600,  expire: 2592000 }, // 1h refresh, 30d fallback
  static:   { stale: 3600, revalidate: 86400, expire: 7776000 }, // 1d refresh, 90d fallback
  airing:   { stale: 300,  revalidate: 1800,  expire: 2592000 }, // 30m refresh, 30d fallback
  max:      { stale: 86400, revalidate: 604800, expire: 7776000 },
  detail:   { stale: 900,  revalidate: 21600, expire: 7776000 }, // 6h refresh, 90d fallback
},
```

Freshness and longevity are separate knobs: `revalidate` keeps volatile reads turning over quickly (the server serves stale instantly and refreshes in the background), while `expire` stays weeks-to-months so an outage keeps serving the last good payload instead of error panels. `stale` is the client router cache window and stays at a few minutes (never below Next's 30 s prerender floor). The CDN `Vercel-CDN-Cache-Control` windows in the same file mirror the refresh windows (home 1h, detail 6h, static 1d, calendar 30m) with long `stale-while-revalidate` tails.

### 1.3 Cross-Cutting Concerns

**Instant Navigations.** With `cacheComponents` on, every route must resolve to one of three states, or the dev server raises an Instant Insights error:

- **Stream** — wrap the dynamic part in `<Suspense>`; the user gets a shell instantly, content streams in.
- **Cache** — mark the read `"use cache: remote"` with a `cacheTag`/`cacheLife`; the user gets a previously-cached UI instantly.
- **Block** — explicitly opt out with `export const instant = false` on a route that should wait for the full server response before navigating (e.g., a page where a stale/loading shell would be actively misleading). Exactly one route uses it: `/airing`, which holds no content of its own and always redirects to `/airing/<day>`, so there is no shell worth streaming. Everything else is streamed or cached, which is the point of §2–§5.

**Partial Prefetching, precisely.** Next.js prefetches one reusable shell **per route template**, not per link. A grid of 40 `MediaCard`s linking to `/anime/[id]` triggers exactly one shell prefetch for that template, cached client-side and reused across every card — not 40 separate requests. This means the default (`prefetch="auto"`, i.e. no `prefetch` prop) is already cheap on `MediaCard`; see §3.10 for what `HoverPrefetchLink` actually buys on top of that baseline.

**Error boundaries.** `components/ui/error-boundary.tsx` is built on the stable `catchError` API, not a third-party error-boundary library, because it's the only mechanism that doesn't swallow `notFound()`/`redirect()` calls thrown from Server Components beneath it, and it exposes a retry function.

A boundary alone **cannot** carry the AniList error type: Next forwards a Server Component error to the client as a generic message plus a `digest`, so `instanceof AniListError` is always false there and every failure would collapse into one fallback. Degraded reads are therefore converted into a value on the server by `features/anime/lib/safe-read.ts` and rendered as `components/ui/source-error.tsx`, which is what keeps rate-limited / outage / network states distinct in production. Detection is structural (`name` + `kind`) rather than `instanceof`, because the server bundle can carry more than one copy of `lib/anilist-errors`.

```tsx
"use client";
import { catchError, type ErrorInfo } from "next/error";

export function boundary(title: string) {
  return catchError<{ title: string }>((props, info: ErrorInfo) => (
    <ErrorPanel title={props.title} message={info.error.message} onRetry={info.retry} />
  ));
}
```

**View Transitions.** One primitive, reused everywhere instead of ad hoc CSS:

```tsx
// components/ui/crossfade.tsx
import { ViewTransition } from "react";

export function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page-fade-in" exit="page-fade-out" default="none">
      {children}
    </ViewTransition>
  );
}

export function Crossfade({
  children,
  name = "content-swap",
}: {
  children: React.ReactNode;
  name?: string;
}) {
  return (
    <ViewTransition name={name} share="auto" enter="auto" default="none">
      {children}
    </ViewTransition>
  );
}
```

`PageTransition` wraps page content for the subtle navigation fade; `Crossfade` pairs with a changing `key` (e.g. the selected airing day) so old and new content swap in place. `default="none"` keeps either animation from firing during unrelated transitions.

**Deep prefetch on hover.**

```tsx
// components/ui/hover-prefetch-link.tsx
"use client";
import Link from "next/link";
import { useState, type ComponentProps } from "react";

export function HoverPrefetchLink({
  href,
  onMouseEnter,
  onFocus,
  onTouchStart,
  ...props
}: ComponentProps<typeof Link>) {
  const [intent, setIntent] = useState(false);
  return (
    <Link
      {...props}
      href={href}
      prefetch={intent ? true : null}
      onMouseEnter={(e) => {
        setIntent(true);
        onMouseEnter?.(e);
      }}
      onFocus={(e) => {
        setIntent(true);
        onFocus?.(e);
      }}
      onTouchStart={(e) => {
        setIntent(true);
        onTouchStart?.(e);
      }}
    />
  );
}
```

---

## 2. Route: `/` — Homepage

### 2.1 UX Goals

A fast, visual entry point that sells the breadth of the catalog and routes people into a collection or a specific title — not a full browse surface itself.

### 2.2 Page Wireframe Hierarchy

```text
[Site Header]
├── <HeroCarousel />            — Full-bleed featured anime (hero-carousel.tsx)
├── <TrendingIndex />           — 01 Trending: large still + numbered ledger
├── <SeasonMosaic />            — 02 This season: poster + four covers
├── <AiringNowSection />        — 03 Tonight (airing-home-section.tsx)
├── <RankingList />             — 04 Top 100 ledger
├── <UpcomingStrip />           — 05 Coming soon
├── <GenreIndex />              — 06 By mood: links into /anime/trending?genre=X
[Site Footer]
```

### 2.3 Section Ordering Rationale

Trending leads because it's the most volatile, highest-engagement signal — it's the reason to come back. Popular-this-season follows because it answers "what's actually airing now." Top 100 and Upcoming are evergreen/anticipatory, so they sit lower where they're discovered rather than demanded. Genre pills sit last as a lateral escape hatch into deeper browsing.

### 2.4 Component Tree

```text
HomePage (server)
├── HeroCarousel (client — drag, arrow keys, autoplay)
├── HomeTrending / HomeSeason / HomeTonight / HomeRanking / HomeUpcoming
│   (server, async, each its own Suspense boundary; all read ONE cached feed)
│   └── MediaCard × N (server)
└── HomeGenres (server — reads the GENRES constant, not a query)
```

### 2.5 Server / Client Boundary

Sections are server components; the only client island is `HeroCarousel` (drag, arrow keys, autoplay). All other interactivity is `<Link>` navigation, which needs no client component.

### 2.6 AniList Query Plan

All six feed sections share **one** cached AniList request per hourly bucket: `getHomeFeed(getHomeBucket())` runs a single `HomeFeed` query in `anime-queries.ts` with aliased `Page` selections (`trending`, `popular`, `upcoming`, `alltimepopular`, `top100`, `airing`), then each section slices the entries it needs. Four separate calls used to cost four paced round trips on a cold render. `getHomeBucket()` rounds `Date.now()` down to the hour so the argument is also the cache key's revalidate window — a 5-minute bucket created a fresh entry nobody reused, and a new origin call every time.

```graphql
query HomeFeed($season: MediaSeason, $seasonYear: Int, $airingStart: Int, $airingEnd: Int) {
  trending: Page(page: 1, perPage: 14) {
    media(type: ANIME, sort: [TRENDING_DESC], isAdult: false) {
      ...MEDIA_CARD_FIELDS
    }
  }
  popular: Page(page: 1, perPage: 5) {
    media(
      type: ANIME
      sort: [POPULARITY_DESC]
      season: $season
      seasonYear: $seasonYear
      isAdult: false
    ) {
      ...MEDIA_CARD_FIELDS
    }
  }
  upcoming: Page(page: 1, perPage: 7) {
    media(type: ANIME, status: NOT_YET_RELEASED, sort: [POPULARITY_DESC], isAdult: false) {
      ...MEDIA_CARD_FIELDS
    }
  }
  alltimepopular: Page(page: 1, perPage: 7) {
    media(type: ANIME, sort: [POPULARITY_DESC], isAdult: false) {
      ...MEDIA_CARD_FIELDS
    }
  }
  top100: Page(page: 1, perPage: 10) {
    media(type: ANIME, sort: [SCORE_DESC], isAdult: false) {
      ...MEDIA_CARD_FIELDS
    }
  }
  airing: Page(perPage: 12) {
    airingSchedules(airingAt_greater: $airingStart, airingAt_lesser: $airingEnd, sort: [TIME]) {
      episode
      airingAt
      media {
        ...AIRING_MEDIA_FIELDS
        externalLinks {
          url
          site
          type
          icon
          color
        }
      }
    }
  }
}
```

`MEDIA_CARD_FIELDS` and `AIRING_MEDIA_FIELDS` are the shared TS string fragments in `anime-queries.ts`. `HomeGenres` does not query at all: AniList's genre list is a closed set of nineteen values, so `GENRES` in `anime-queries.ts` is a plain constant. Serving it from there removes an origin call from every cold homepage and browse render.

### 2.7 Cache Architecture

The batched feed is tagged `anime:home:feed` (plus global `anime`) with the `home` profile. The homepage no longer shares collection-scoped browse tags: one request serves all sections, so one homepage-specific tag is the correct invalidation unit. `cacheLife("home")` revalidates hourly and `getHomeBucket()` rounds to that hour so the cache key does not churn between revalidations.

### 2.8 Prefetch Architecture

The section "See all" links to `/anime/trending` etc. use `HoverPrefetchLink` (§1.3) — these are the five highest-value destinations on the site, worth the deeper per-link prefetch. `MediaCard` links use the default `prefetch="auto"` (shell-only, shared per §1.3).

### 2.9–2.10 Streaming & Suspense

Each homepage section is its own `<Suspense>` boundary with a skeleton matching its exact card count and aspect ratio — a slow AniList response on one row never blocks the others.

### 2.11 State Management

None. Fully static composition of server data.

### 2.12–2.14 Loading, Error, Empty

- Loading: per-section skeleton (`HomeSectionSkeleton`, fixed card count, zero CLS).
- Error: `ErrorBoundary` per row — a failed row shows a compact "Couldn't load this row" inline, not a full-page failure.
- Empty: not realistically reachable (AniList always has trending/popular data), but each section still guards against a zero-length response with a "Nothing here yet" fallback rather than rendering an empty row.

### 2.15 Responsive Behavior

Section layouts differ per kind (`row` / `mosaic` / `list` / `wide`) rather than sharing one responsive row; each is a static grid that reflows to one column on mobile.

### 2.16 Accessibility Checklist

- [x] `HeroCarousel` CTA is a real `<a>`/`<Link>`, not a div with a click handler
- [x] Each section names its collection via `aria-labelledby` on `SectionHeader`'s heading id
- [ ] Images: meaningful `alt` (`"${title} cover"`), decorative banner images `alt=""`
- [ ] `prefers-reduced-motion`: hero autoplay/parallax (if any) disabled

### 2.17 SEO Checklist

- [ ] `generateMetadata`: site-level title/description, canonical `/`
- [ ] Open Graph: default site image
- [ ] JSON-LD: `WebSite` + `SearchAction` (if search is wired to accept a query param)

### 2.18 Performance Checklist

- [ ] Hero image: `priority` on the `<Image>`, explicit `sizes`
- [x] Below-fold section images: `loading="lazy"`
- [ ] No client JS beyond theme toggle / header interactions

### 2.19 Animation Opportunities

`Crossfade` around each section's content — rows crossfade in as they resolve rather than popping in. Card → detail uses `view-transition-name: browse-card-{id}` on the cover image, shared with the browse grid (§3.21) so the same transition works from either entry point.

### 2.20 Future Extensibility

- A "Continue watching" or "For you" row is explicitly out of scope (§ scope note) — it requires accounts.
- Additional rows (e.g., "Recently Added") are additive: a new `collection-config.ts` entry plus a new section component.

### 2.21 Folder Structure for This Page

Covered by §1.1 — no page-specific additions.

---

## 3. Route: `/anime/*` — Browse Collections

**Design principle**: each collection is an independent, indexable, canonical page — not a filter state of one route. The path encodes collection identity; query params encode transient filters. Each collection gets its own metadata, cache freshness, SEO surface, and internal link equity.

### 3.1 Route Map

| Route                   | Collection          | AniList `sort`      | Fixed args                                                                      | Redirect source |
| ----------------------- | ------------------- | ------------------- | ------------------------------------------------------------------------------- | --------------- |
| `/anime/trending`       | Trending Now        | `[TRENDING_DESC]`   | `type: ANIME, isAdult: false`                                                   | `/anime` → 308  |
| `/anime/popular`        | Popular This Season | `[POPULARITY_DESC]` | `type: ANIME, season: <current>, seasonYear: <current>, isAdult: false`         | —               |
| `/anime/top100`         | Top 100             | `[SCORE_DESC]`      | `type: ANIME, isAdult: false`                                                   | —               |
| `/anime/upcoming`       | Upcoming            | `[POPULARITY_DESC]` | `type: ANIME, status: NOT_YET_RELEASED, isAdult: false`                         | —               |
| `/anime/alltimepopular` | All-Time Popular    | `[POPULARITY_DESC]` | `type: ANIME, isAdult: false`                                                   | —               |
| `/anime/seasonal`       | Seasonal            | `[POPULARITY_DESC]` | `type: ANIME, isAdult: false` (redirects to `?season=<current>&year=<current>`) | —               |

The `/anime` → `/anime/trending` and `/manga` → `/manga/trending` redirects live in `next.config.ts` (`permanent: true`, a real 308, consolidating inbound links/ranking signal rather than a temporary hop). Clean collection URLs `/anime/{collection}` and `/manga/{collection}` are rewritten in `beforeFiles` onto the nested `collections/[collection]` route files; direct hits on those nested paths 308 back to the clean URL. The shared collection vocabulary is `lib/collection-routes.ts`.

`sort` is always passed as a list — `[MediaSort]`, not a bare enum — per AniList's schema.

Detail routes keep the numeric id as identity and append a readable title/name slug (`/anime/21/one-piece`, `/character/40/monkey-d-luffy`); the bare id URL remains valid, canonical metadata/sitemap/internal links use the slug, and the reserved anime/manga subpage segments (`cast`, `episodes`, `franchise`, `reviews`) stay on `/{anime|manga}/[id]/[section]`.

### 3.2 URL Design

```text
/anime/trending?genre=action&format=tv
/anime/trending?tag=Isekai
/anime/trending?sort=score&score=80&length=medium
/reviews
/rankings?season=fall&year=2026
/airing/calendar.ics
/anime/top100?search=Attack
/anime/popular?season=summer&year=2026&genre=comedy
/anime/upcoming?format=movie&format=ova
/anime/alltimepopular?country=jp
```

Enum-valued params (`genre`, `format`, `status`, `season`, `country`, `length`, `source`) are written lowercase for readable URLs. Parsing is case-insensitive and normalises to the canonical AniList value, so old uppercase links still resolve. `sort` uses friendly aliases (`trending`, `popular`, `score`, `newest`, `oldest`); `score`, `popularity`, and `decade` are numeric. Free-text `search` keeps the visitor's casing. Tags keep their canonical AniList casing (`?tag=Isekai`) because the vocabulary is live rather than a closed enum; at most three are accepted.

| Param           | Type               | AniList arg                    | Notes                                                                                                                                                                                                                               |
| --------------- | ------------------ | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `genre`         | string, repeatable | `genre_in: [String]`           | Multi-select checkboxes; repeated `?genre=` values collect into one array (§3.22).                                                                                                                                                  |
| `tag`           | string, repeatable | `tag_in: [String]`             | AniList media tags (max 3), e.g. `?tag=Isekai`; backed by a searchable picker and `/tag/{name}` landing pages.                                                                                                                      |
| `genreExclude`  | string, repeatable | `genre_not_in: [String]`       | Excluded genres; same canonicalisation/caps as `genre`.                                                                                                                                                                             |
| `tagExclude`    | string, repeatable | `tag_not_in: [String]`         | Excluded tags; same casing/caps as `tag`.                                                                                                                                                                                           |
| `format`        | string, repeatable | `format_in: [MediaFormat]`     | Written lowercase (`tv_short`) and normalised to AniList's uppercase enum. Multiple values map to `format_in`.                                                                                                                      |
| `status`        | string, repeatable | `status_in: [MediaStatus]`     | Same reasoning as `format` — checkboxes map to `_in`.                                                                                                                                                                               |
| `formatExclude` | string, repeatable | `format_not_in: [MediaFormat]` | Same lowercase canonicalisation and media-type scoping as `format`.                                                                                                                                                                 |
| `statusExclude` | string, repeatable | `status_not_in: [MediaStatus]` | Same casing as `status`.                                                                                                                                                                                                            |
| `year`          | number             | `seasonYear`                   | Only meaningful alongside `season` per AniList's own docs ("Requires season argument").                                                                                                                                             |
| `season`        | string             | `season`                       | `WINTER \| SPRING \| SUMMER \| FALL`                                                                                                                                                                                                |
| `country`       | string             | `countryOfOrigin`              | ISO 3166-1 alpha-2 (`JP`, `KR`, `CN`) — AniList's `CountryCode` enum.                                                                                                                                                               |
| `sort`          | string             | `sort`                         | Friendly alias: `trending`, `popular`, `score`, `newest`, `oldest`, `favourites`, `title`, `updated`, `ended`, plus `episodes`/`duration` (anime) and `chapters`/`volumes` (manga); absent means the collection's configured order. |
| `score`         | number             | `averageScore_greater`         | Minimum average score (0–100). The query sends `score - 1` so the bound is inclusive.                                                                                                                                               |
| `scoreMax`      | number             | `averageScore_lesser`          | Maximum average score (0–100, inclusive via `+1`).                                                                                                                                                                                  |
| `popularityMax` | number             | `popularity_lesser`            | Maximum popularity (inclusive via `+1`).                                                                                                                                                                                            |
| `tagRank`       | number             | `minimumTagRank`               | Minimum tag rank (0–100); only sent when a tag filter is present.                                                                                                                                                                   |
| `provider`      | number             | `licensedById_in`              | External-link source id (e.g. Crunchyroll = 5) from the cached `ExternalLinkSourceCollection`; titles licensed/streamed there only.                                                                                                 |
| `popularity`    | number             | `popularity_greater`           | Minimum list popularity. The query sends `popularity - 1` so the bound is inclusive.                                                                                                                                                |
| `studio`        | number             | `Studio.media` connection      | Studio id catalog mode (§3.22): replaces collection args except `sort`; nodes post-filtered by media type.                                                                                                                          |
| `character`     | number             | `Character.media` connection   | Character id catalog mode (§3.22): `media(type:)` server-filtered; wins over `studio` when both are set.                                                                                                                            |
| `length`        | string             | `episodes_*` / `chapters_*`    | `short` (≤12), `medium` (13–24), `long` (25–49), `very-long` (50+). Anime measures episodes, manga chapters (same thresholds).                                                                                                      |
| `source`        | string, repeatable | `source_in`                    | Any of the fifteen `MediaSource` values, written lowercase (`manga`, `light_novel`, `original`, …). Domain field is `sources[]`; the URL param stays `source`.                                                                      |
| `decade`        | number             | `startDate_greater`/`_lesser`  | Decade start year (e.g. `2020`); maps to start-date bounds for that decade.                                                                                                                                                         |
| `search`        | string             | `search`                       | Free text, scoped within the collection's other args.                                                                                                                                                                               |
| `isAdult`       | boolean            | `isAdult`                      | Default `false` on every collection.                                                                                                                                                                                                |
| `page`          | number             | —                              | See §3.8 — **not** forwarded to AniList as a page-1-through-N URL; it exists only to seed the client accumulator on a fresh load, not for classic pagination.                                                                       |

**Studio filtering** is deferred — AniList's `Media` query has no `studio` filter arg. See §3.22 for the `Studio.media` migration path.

### 3.3 UX Goals

- Each collection is a real destination: distinct `<h1>`, metadata, canonical URL.
- Switching collections is a full navigation, never client-side state.
- Filters share one UI across all six collections.
- Infinite scroll within a collection, no page-number UI.
- Mobile: filter drawer. Desktop: sticky sidebar.
- Search is debounced, updates the URL, never a full navigation.

### 3.4 Page Wireframe Hierarchy (shared across all 6 routes)

```text
[Site Header]
├── <CollectionNav />           — Tab bar: Trending | Popular | Top 100 | Upcoming | All-Time
├── <h1>                        — pageHeading from collection-config.ts
├── <SearchBar />                — Sticky below heading
├── [Desktop Layout]
│   ├── <FilterSidebar />       — Left sidebar (desktop), drawer (mobile)
│   │   ├── Genre checkboxes
│   │   ├── Format checkboxes
│   │   ├── Year select / Season select
│   │   ├── Status checkboxes
│   │   ├── Country select
│   │   └── Adult content toggle
│   └── <BrowsePageResults />   — browse-page-shell.tsx
│       ├── <ActiveFilters />   — Removable chips
│       └── <BrowsePaginator /> — Infinite-scrolling grid
│           ├── <ResultsGrid /> / <MediaGrid />
│           └── <BrowsePageRail /> — floating page numbers
[Site Footer]
```

### 3.5 Component Tree (each collection page follows this pattern)

```tsx
// app/(browse)/anime/trending/page.tsx
import { CollectionPage } from "@/features/anime/components/collection-page";
import { getCollectionMetadata } from "@/features/anime/lib/collection-config";

import type { Metadata } from "next";

export function generateMetadata(): Metadata {
  return getCollectionMetadata("trending");
}

export default function TrendingPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return <CollectionPage collection="trending" searchParams={searchParams} />;
}
```

All six route files are this ~15-line shell with only the `collection` string and `generateMetadata` call changing. `CollectionPage` owns the shared page composition (`CollectionNav`, `SearchBar`, `FilterSidebar`, `Suspense` + `ErrorBoundary` + results). No route exports `prefetch`: Next 16.5's Partial Prefetching already gives each route template a shared shell, and `HoverPrefetchLink` escalates only on intent (§3.10). `CollectionNav`, `SearchBar`, and `FilterSidebar` take **no `searchParams` prop at all** — see §3.6 for why, and how they read the URL themselves. `AnimeResults` is the only component that needs parsed filters, and it gets them already-parsed at the page boundary — never the raw `searchParams` promise.

### 3.6 Server / Client Boundary

| Component                                    | Boundary                                                   | How it gets URL state                                                                                                                                                                   |
| -------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Collection `page.tsx`                        | Server                                                     | `searchParams.then()`, passed only into `AnimeResults`                                                                                                                                  |
| `CollectionNav`                              | Client                                                     | `usePathname()` for active-tab styling — doesn't need search params at all                                                                                                              |
| `SearchBar`                                  | Client                                                     | `useSearchParams()` + `useSyncSearchParamToInput` (syncs uncontrolled input from the URL on mount/soft-nav), writes via `router.replace(..., { scroll: false })` inside `useTransition` |
| `FilterSidebar`                              | Client                                                     | `useSearchParams()` directly — reads current filter state itself, writes the same way as `SearchBar`                                                                                    |
| `ActiveFilters`                              | Client                                                     | Receives the page's parsed `AnimeFilters`; removes one param at a time via `router.replace`                                                                                             |
| `AnimeResults`                               | Server (async)                                             | Receives already-parsed `AnimeFilters`, fetches page 1                                                                                                                                  |
| `BrowsePaginator` / `InfiniteScrollSentinel` | Client                                                     | See §3.8                                                                                                                                                                                |
| `MediaCard`                                  | Server (parent) ↦ Client only for the hover-intent wrapper | `HoverPrefetchLink`                                                                                                                                                                     |

This is the one substantive fix from the previous draft: `FilterSidebar` used to receive `searchParams` as a prop from the server page — that both violated the "components get parsed values, not raw route props" rule _and_ was inconsistent with §3.11/§3.12 describing it as rendering instantly with no Suspense boundary (consuming an unresolved promise prop in a Client Component needs `use()`, which needs Suspense above it). Every client component that needs the current filter state now reads it directly via `useSearchParams()`, matching how `next16-social-media`'s `Search` and `FeedTabs` components do it — no prop threading, no boundary mismatch.

### 3.7 AniList Query Plan

One query builder, branching on collection config:

```graphql
query BrowseCollection(
  $page: Int
  $perPage: Int
  $sort: [MediaSort]
  $season: MediaSeason
  $seasonYear: Int
  $status: MediaStatus
  $statusIn: [MediaStatus]
  $formatIn: [MediaFormat]
  $genreIn: [String]
  $country: CountryCode
  $search: String
  $isAdult: Boolean
) {
  Page(page: $page, perPage: $perPage) {
    pageInfo {
      hasNextPage
      total
    }
    media(
      type: ANIME
      sort: $sort
      season: $season
      seasonYear: $seasonYear
      status: $status
      status_in: $statusIn
      format_in: $formatIn
      genre_in: $genreIn
      countryOfOrigin: $country
      search: $search
      isAdult: $isAdult
    ) {
      id
      title {
        romaji
        english
        userPreferred
      }
      coverImage {
        extraLarge
        large
      }
      bannerImage
      averageScore
      popularity
      format
      episodes
      status
      season
      seasonYear
      genres
    }
  }
}
```

Fixed per-collection args (`sort`, `status` for Upcoming, `season`/`seasonYear` for Popular) come from `collection-config.ts`; user-controlled args come from `parseFilters()`. `status` (singular, fixed) and `status_in` (repeatable, user-controlled) can both be present — AniList applies them as an implicit AND, which is what we want (e.g., Upcoming's fixed `status: NOT_YET_RELEASED` plus a user's `status_in` filter would just be redundant/no-op in practice, so the UI hides the Status filter entirely on the Upcoming route rather than letting the two fight).

**Studio branch** (only when `filters.studio` is present — deferred per §3.2, documented here for the eventual migration): AniList has no `studio` arg on `Media`. The alternative root query is `Studio`, whose `media` field is a standard `MediaConnection` (`edges`/`nodes`/`pageInfo`, per AniList's Connections guide) supporting its own `sort`/`page`/`perPage`:

```graphql
query BrowseByStudio($studioName: String, $page: Int, $perPage: Int, $sort: [MediaSort]) {
  Studio(search: $studioName) {
    id
    name
    media(sort: $sort, page: $page, perPage: $perPage, type: ANIME) {
      pageInfo {
        hasNextPage
        total
      }
      nodes {
        id
        title {
          romaji
          english
          userPreferred
        }
        coverImage {
          extraLarge
          large
        }
        averageScore
        popularity
        format
        episodes
        status
        genres
      }
    }
  }
}
```

`anime-queries.ts` picks the root field at request time based on whether `filters.studio` is set — same response shape downstream (`{ items, hasNextPage, total }`), different GraphQL root.

### 3.8 Infinite Scrolling — Server Function returns rendered RSC, not JSON

The naive version of this (client fetches JSON, re-renders `MediaCard` on the client) would force `MediaCard` to exist as a client component too. Instead, the Server Function renders the cards itself and hands the client already-built React nodes to append — `MediaCard`/`MediaGrid` stay 100% server components:

```tsx
// features/anime/components/browse-page-action.tsx
"use server";

import { getBrowseCollection } from "@/features/anime/anime-queries";
import { MediaGrid } from "@/features/anime/components/media-grid";

import type { AnimeCollection, AnimeFilters } from "@/features/anime/types/anime";
import type { ReactNode } from "react";

export type BrowsePage = { node: ReactNode; hasMore: boolean };

export async function renderBrowsePage(
  collection: AnimeCollection,
  filters: AnimeFilters,
  page: number,
): Promise<BrowsePage> {
  const { items, hasNextPage } = await getBrowseCollection(collection, filters, page);
  const capped = collection === "top100" ? page * 25 <= 100 : true;
  return { hasMore: hasNextPage && capped, node: <MediaGrid.Items items={items} /> };
}
```

```tsx
// features/anime/components/browse-paginator.tsx
"use client";
import { Suspense, use, useState, useTransition, type ReactNode } from "react";

import { Crossfade } from "@/components/ui/crossfade";

import type { BrowsePage } from "./browse-page-action";

export function BrowsePaginator({
  initialPage,
  renderPage,
  skeleton,
}: {
  initialPage: Promise<BrowsePage>;
  renderPage: (page: number) => Promise<BrowsePage>;
  skeleton: ReactNode;
}) {
  const [pages, setPages] = useState([initialPage]);
  const [isPending, startTransition] = useTransition();

  function loadMore() {
    const next = renderPage(pages.length + 1);
    startTransition(() => setPages((prev) => [...prev, next]));
  }

  return (
    <>
      {pages.map((page, i) => (
        <Suspense key={i} fallback={skeleton}>
          {i === 0 ? (
            <PageContent page={page} />
          ) : (
            <Crossfade>
              <PageContent page={page} />
            </Crossfade>
          )}
        </Suspense>
      ))}
      <InfiniteScrollSentinel onIntersect={loadMore} disabled={isPending} />
    </>
  );
}

function PageContent({ page }: { page: Promise<BrowsePage> }) {
  const { node } = use(page);
  return node;
}
```

`InfiniteScrollSentinel` is a small `IntersectionObserver` leaf with a large (~600px) root margin, so `loadMore()` fires before the user actually reaches the bottom — the fetch is usually resolved by the time they arrive. It unmounts itself once the most recent page's `hasMore` is `false`.

**The explicit tradeoff** (same one a page-number `?page=` URL scheme runs into, documented directly in `next16-social-media`'s `Feed` component): putting `page` in the URL and re-rendering pages 1 through N on every "load more" gives a shareable, revalidatable URL but re-fetches everything already loaded. Accumulating pages in client state (what's above) fetches only the new page and feels right for a scroll-heavy grid, but the URL no longer reflects scroll depth, and accumulated pages sit outside `cacheLife` revalidation until the next hard navigation. **This is the right tradeoff for a browse grid** — filters and search still live in the URL and are fully shareable/bookmarkable (§3.2); only "how far you've scrolled into this result set" is client-only, which is exactly the part nobody expects a URL to capture. `AnimeResults` (page 1) seeds `BrowsePaginator`'s `initialPage` with a promise that resolves from the already-cached server render, so the very first screenful is still real SSR + `"use cache: remote"`, not client-fetched.

`top100` caps itself at 100 loaded items (`page * 25 <= 100` in the action above) and the sentinel disables past that point, replaced by an end-of-results message.

### 3.9 Cache Architecture

| Collection       | cacheTag (base)                      | cacheLife               | Rationale                                                               |
| ---------------- | ------------------------------------ | ----------------------- | ----------------------------------------------------------------------- |
| Trending         | `anime:browse:trending:{hash}`       | `trending` (~60s stale) | Changes hour to hour.                                                   |
| Popular          | `anime:browse:popular:{hash}`        | `home` (~5min stale)    | Seasonal; stable for weeks but should track the season.                 |
| Top 100          | `anime:browse:top100:{hash}`         | `static` (~1hr stale)   | Evergreen; high scores move glacially.                                  |
| Upcoming         | `anime:browse:upcoming:{hash}`       | `home` (~5min stale)    | New announcements trickle in.                                           |
| All-Time Popular | `anime:browse:alltimepopular:{hash}` | `home` (~5min stale)    | Very slow-moving, but benefits from more frequent refresh than Top 100. |
| Genre list       | `anime:genres`                       | `static`                | Effectively static.                                                     |

`hash` is a deterministic, sorted string of the _user-controlled_ filter values only — the fixed per-collection args aren't part of it, since they're already encoded in the tag's `{collection}` segment (e.g., `anime:browse:trending:format=TV;genre=Action`, `anime:browse:trending:` with no suffix for the unfiltered view). Every `getBrowseCollection` call in `anime-queries.ts` sets `cacheTag('anime')`, `cacheTag('anime:browse:' + collection)`, and `cacheTag(scopedTag)` — global, collection, and scoped — so a manual `updateTag('anime:browse:trending')` (if ever needed from an admin tool) invalidates every filtered variant of Trending without touching Top 100.

**No app-level mutations invalidate these tags** — this is a read-only site, so `cacheLife` expiry is the only invalidation path. There is no `updateTag()` call anywhere in `features/anime/`.

### 3.10 Prefetch Architecture

- `CollectionNav`'s six tab links: `HoverPrefetchLink` — these are exactly the "sidebar with twenty chat links" case from Next.js's own Partial Prefetching writeup, except with six links instead of twenty. Default `prefetch="auto"` already gives each of the five route templates a shared shell; `HoverPrefetchLink` upgrades to `prefetch={true}` on hover/focus/touch-intent, which pulls in the `"use cache: remote"`-marked collection data itself (not just the shell) for whichever tab the user is actually about to click.
- `MediaCard` links to `/anime/[id]`: plain `<Link>`, default `prefetch="auto"`. Because Partial Prefetching shares one shell per route template, a 40-card grid doesn't multiply into 40 prefetch requests — it's already just the one `/anime/[id]` shell, prefetched once. There's no need to gate this behind hover the way the previous draft did; that concern was solving a problem 16.3 already solves for you.
- No route exports `prefetch = 'allow-runtime'` any more. Partial Prefetching already shares one shell per route template; `HoverPrefetchLink` escalates a link to `prefetch={true}` only on pointer/focus/touch intent, which is the scoped version of the same "deeper prefetch on click intent" idea without a route-wide config.
- Filter/search changes trigger `router.replace`, not a prefetch — they're not "about to navigate," they're already navigating.

### 3.11–3.12 Streaming & Suspense

| Boundary                                      | Fallback                                                                                 |
| --------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `AnimeResults` (page 1)                       | `AnimeResultsSkeleton` — grid of card skeletons matching real breakpoints                |
| Pages 2+ (`BrowsePaginator`)                  | Same skeleton, wrapped in `Crossfade`                                                    |
| `CollectionNav`, `SearchBar`, `FilterSidebar` | None needed — all client-rendered from `useSearchParams()`, no server fetch, no boundary |

### 3.13 State Management

- Collection identity: the path. Never state.
- Filters/search: URL search params, read via `useSearchParams()` in every client leaf that needs them — never threaded down as server props.
- Scroll depth: `BrowsePaginator`'s local `pages` array (§3.8) — intentionally not in the URL.
- Search debounce: 300ms before the `router.replace` fires.

### 3.14 Loading UI

Initial: `AnimeResultsSkeleton` with 20 placeholders. Load more: one skeleton page appended, crossfaded in. Collection switch: full navigation, brand-new Suspense boundary and skeleton (this is a real page load, not a transition to animate around).

### 3.15–3.16 Error Handling & Empty States

- `ErrorBoundary` around `AnimeResults` — a failed AniList call takes down the grid, not the header/filters.
- Rate limiting (AniList: 90 req/min, 429 with `X-RateLimit-Remaining`/`Retry-After`): `lib/anilist.ts` classifies this distinctly from a generic failure so the boundary can say "We're fetching a lot of anime data — try again in a moment" instead of a bare error.
- Empty search: _"No anime found matching '[search]' in [collection]."_ + Clear Filters.
- Empty filters: _"No anime match these filters in [collection]."_ + Clear All.
- Empty Upcoming: _"No upcoming anime announced yet. Check back soon!"_ — a legitimate between-season state, not an error.

### 3.17 Responsive Behavior

| Breakpoint          | Layout                                                                                |
| ------------------- | ------------------------------------------------------------------------------------- |
| Mobile (<768px)     | Single column. `CollectionNav`: horizontal scroll tabs. Filters: bottom-sheet drawer. |
| Tablet (768–1024px) | 2-column grid. Filters: collapsible panel.                                            |
| Desktop (>1024px)   | 3–5 column grid. Filters: fixed 240px sidebar.                                        |

### 3.18 Accessibility Checklist

- [ ] `CollectionNav`: `role="tablist"` / `role="tab"` / `aria-selected`
- [ ] Filter controls: keyboard-navigable, correct `role`/`aria-checked`
- [ ] Filter drawer: focus trap, `aria-label`, closes on Escape
- [ ] Active filter chips: removable via keyboard
- [ ] `SearchBar`: `role="searchbox"`, `aria-label="Search anime"`
- [ ] Result count: `aria-live="polite"`
- [ ] Sentinel/load-more region: `aria-label="Load more anime"`
- [ ] `role="list"` / `role="listitem"` on the grid
- [ ] `prefers-reduced-motion`: no scroll animation on filter change

### 3.19 SEO Strategy

Every collection route is real, canonical, indexable content — no `noindex`, no thin-content label.

```tsx
// features/anime/lib/collection-config.ts
export function getCollectionMetadata(collection: AnimeCollection): Metadata {
  const c = COLLECTIONS[collection];
  return {
    title: c.title,
    description: c.description,
    openGraph: { title: c.title, description: c.description, type: "website" },
    alternates: { canonical: `/anime/${collection}` },
  };
}
```

| Collection       | Title                                 | Description                                                         |
| ---------------- | ------------------------------------- | ------------------------------------------------------------------- |
| Trending         | "Trending Anime — AniNext"            | "See what anime is trending right now based on community activity." |
| Popular          | "Popular Anime This Season — AniNext" | "The most popular anime airing this season."                        |
| Top 100          | "Top 100 Anime of All Time — AniNext" | "The 100 highest-rated anime of all time, ranked by user scores."   |
| Upcoming         | "Upcoming Anime — AniNext"            | "The most anticipated upcoming anime."                              |
| All-Time Popular | "Most Popular Anime — AniNext"        | "The most popular anime of all time by community engagement."       |

- [ ] Every route exports collection-specific `generateMetadata`
- [ ] Canonical is the bare collection path; **filtered URLs (with query params) also canonicalize to the bare path** to avoid duplicate indexing of every filter combination
- [ ] `<h1>` per collection, semantic `<section>` around results
- [ ] JSON-LD `ItemList` with `ListItem` entries for the first page of results
- [ ] `/anime` → `/anime/trending` is a real 308 (`permanentRedirect`, §3.1), so ranking signal consolidates rather than resetting

### 3.20 Performance Checklist

- [ ] Filter sidebar: zero blocking fetch, purely client-rendered from the URL
- [x] Genre list: a plain `GENRES` constant in `anime-queries.ts` — no query, no cache entry, no origin call
- [ ] Collection switch: full navigation → new cache entry with the correct `cacheLife` for that collection
- [ ] Images: responsive `sizes`, `loading="lazy"` below the fold
- [ ] Virtualization considered, rejected — grid + lazy images is sufficient at this scale

### 3.21 Animation Opportunities

- Card → detail: `view-transition-name: browse-card-{id}` on the cover image (shared with the homepage's cards, §2.19).
- New pages appended by `BrowsePaginator`: wrapped in `Crossfade` (§3.8) — only the _newly appended_ page crossfades, not the whole grid.
- Collection switch and filter change: full navigation / `router.replace`, which is already a clean break — no extra transition needed on top.

### 3.22 Future Extensibility

- **Multi-genre** (done): `?genre=` is repeatable, parsed into `AnimeFilters.genre: string[]`, and sent as `genre_in: [String]`; the sidebar uses checkboxes.
- **Tag filters** (done): `?tag=` is repeatable (max 3), parsed into `AnimeFilters.tag: string[]`, sent as `tag_in: [String]`, and backed by a searchable picker over the cached `MediaTagCollection` vocabulary. `/tag/{name}` is a focused landing page; “Open with filters” hands off to `/anime/trending?tag=…`.
- **Global search** (done): `/search?q=` fans out to `Page.media`, `Page.characters`, `Page.staff`, and `Page.studios` in one cached request; the ⌘K palette submits to it.
- **Advanced filters** (done): sort aliases, score/popularity ranges, episode/chapter-length buckets, multi-select source material, decade, minimum tag rank, licensed-by provider, and genre/tag/format/status exclusions map to `MediaSort`, `averageScore_*`, `popularity_*`, `episodes_*`/`chapters_*`, `source_in`, `startDate_*`, `minimumTagRank`, `licensedById_in`, `genre_not_in`, `tag_not_in`, `format_not_in`, and `status_not_in`.
- **Studio/character catalog** (done): `?studio=<id>` and `?character=<id>` browse through the `Studio.media` / `Character.media` connections in `anime-queries.ts` (same `{ items, pageInfo }` shape). Combination policy: entity mode replaces collection args — the connections support only `sort`/`page`/`perPage` (+ `type` for characters), so the sidebar disables the other sections and the search bar in this mode, and the picker links drop other params by construction. Character wins when both ids are present (its connection filters by media type server-side; `Studio.media` mixes types and is post-filtered). Pickers are id-based (type-ahead over `Page.studios`/`Page.characters` via a Server Action returning RSC rows), which resolves the old name→node uniqueness blocker. Picker option links land on the current collection path with only the entity param set.
- **Sort by date**: `START_DATE_DESC` / `END_DATE_DESC` as additional collection variants.
- **New collections**: one `collection-config.ts` entry + one route folder — additive by design (§3.5).

### 3.23 Folder Structure

Covered by §1.1.

### 3.24 Architectural Rationale for Next.js 16.5

Path-based routing is what makes the rest of this section's cache and prefetch story work cleanly: each route gets its own `cacheLife` (§3.9), its own shell (§3.10), and its own Instant Insight compliance (§1.3) independently. Collapsing all six into `/anime?sort=` would force one shared cache profile and one shared shell across data with very different freshness needs — the opposite of what Cache Components is for.

---

## 4. Route: `/anime/[id]` — Detail Page

### 4.1 UX Goals

The hero and core metadata (title, cover, score, synopsis) must be visible immediately — this is the page most likely to be a shared link or a search-engine landing page. Everything else (characters, staff, relations, reviews, recommendations, airing schedule) streams in independently.

### 4.2 Page Wireframe Hierarchy

```text
[Site Header]
├── <AnimeHero />               — banner, cover, title, score, genres, synopsis (Suspense #1)
├── <AnimeInfo />                — format, episodes, studio, source, duration (part of hero query)
├── [Tabs or stacked sections]
│   ├── <AnimeCharacters />     — Suspense #2
│   ├── <AnimeStaff />          — Suspense #3
│   ├── <AnimeAiringSchedule /> — Suspense #4 (only if status is RELEASING/NOT_YET_RELEASED)
│   ├── <AnimeRelations />      — Suspense #5
│   ├── <AnimeRecommendations />— Suspense #6 (AniList's aggregate recs, not personalized)
│   └── (no reviews section — see §4.5)
[Site Footer]
```

### 4.3 Component Tree

All server components, each async and independently fetching. No client components are required on this page in the read-only scope — there's no favorite button, no watchlist toggle, nothing to make interactive beyond `<Link>`s (relations, recommendations, staff/character detail links).

### 4.4 Server / Client Boundary

100% server. This is a direct consequence of removing favorites/watchlist from scope — the earlier draft's only client component on this page was a `FavoriteButton`.

### 4.5 AniList Query Plan (see §4.6 for the batching decision)

The Related section links to `/anime/[id]/franchise`, which reuses the relation
edges in a smaller `Franchise` query (title metadata + relations only) and sorts
anime entries chronologically by start date. Manga and novel nodes stay out of
the timeline because they have no internal detail route.

> **Implemented deviation**: the live page uses one cached `AnimePageBatch` query
> (`ANIME_PAGE_BATCH_QUERY` in `features/anime/anime-queries.ts`) that selects the
> hero fields plus every connection below. The individual queries are kept here as the field contract
> for each section, not as separate origin calls; splitting them again would
> only add round trips against the 30 req/min upstream budget.

```graphql
query AnimeHero($id: Int) {
  Media(id: $id, type: ANIME) {
    id
    title {
      romaji
      english
      native
      userPreferred
    }
    coverImage {
      extraLarge
      large
      color
    }
    bannerImage
    description(asHtml: false)
    averageScore
    meanScore
    popularity
    favourites
    format
    status
    episodes
    duration
    season
    seasonYear
    genres
    source
    studios(isMain: true) {
      nodes {
        id
        name
        siteUrl
      }
    }
    nextAiringEpisode {
      episode
      airingAt
      timeUntilAiring
    }
  }
}
```

```graphql
query AnimeCharacters($id: Int, $page: Int) {
  Media(id: $id) {
    characters(page: $page, perPage: 12, sort: [ROLE, RELEVANCE]) {
      pageInfo {
        hasNextPage
      }
      edges {
        role
        voiceActors(language: JAPANESE) {
          id
          name {
            full
          }
          image {
            medium
          }
        }
        node {
          id
          name {
            full
          }
          image {
            medium
          }
        }
      }
    }
  }
}
```

```graphql
query AnimeStaff($id: Int, $page: Int) {
  Media(id: $id) {
    staff(page: $page, perPage: 10) {
      edges {
        role
        node {
          id
          name {
            full
          }
          image {
            medium
          }
        }
      }
    }
  }
}
```

```graphql
query AnimeRelations($id: Int) {
  Media(id: $id) {
    relations {
      edges {
        relationType(version: 2)
        node {
          id
          title {
            userPreferred
          }
          coverImage {
            large
          }
          format
          status
        }
      }
    }
  }
}
```

```graphql
query AnimeRecommendations($id: Int, $page: Int) {
  Media(id: $id) {
    recommendations(page: $page, perPage: 8, sort: [RATING_DESC]) {
      nodes {
        mediaRecommendation {
          id
          title {
            userPreferred
          }
          coverImage {
            large
          }
          averageScore
        }
      }
    }
  }
}
```

```graphql
query AnimeReviews($id: Int, $page: Int) {
  Media(id: $id) {
    reviews(page: $page, perPage: 3, sort: [RATING_DESC]) {
      nodes {
        id
        summary
        rating
        ratingAmount
        score
        createdAt
        siteUrl
        user {
          name
          avatar {
            medium
          }
        }
      }
    }
  }
}
```

```graphql
query AnimeAiringSchedule($id: Int) {
  Media(id: $id) {
    airingSchedule(notYetAired: true, perPage: 25) {
      nodes {
        episode
        airingAt
      }
    }
  }
}
```

### 4.6 Query Batching Strategy

The original plan split every section below the hero into its own `Media(id: $id) { <one field> }` query. The implementation now makes **one** `AnimePageBatch` request that selects the hero fields and every connection together (`ANIME_PAGE_BATCH_QUERY` in `features/anime/anime-queries.ts`), cached as a single entry. The batch also carries tags, stats/rankings, and the top three reviews, so the richer detail page still costs one origin call.

This is a deliberate degradation-mode tradeoff:

- AniList is capped at 30 req/min. Six independent cached reads meant six origin calls on a cold detail page and six chances to queue behind the limiter; one batch keeps the page at one cold origin call.
- The page still streams: `AnimeHeroSection` and `AnimeDetailBot` each resolve the same cache entry under their own `<Suspense>` boundary, so the skeleton split in `app/(browse)/anime/[id]/page.tsx` is preserved.
- The per-section tags below are still attached to the batch, so a future move back to per-section entries does not need an invalidation redesign.

### 4.7 Cache Architecture

One `getAnimePageBatch(id)` entry carries the union of these tags. Its lifetime is volatility-aware after fetch: `FINISHED` and `CANCELLED` titles use the `static` profile (daily refresh) while airing/upcoming/hiatus titles use `detail` (6h refresh). The manga batch and `getMediaHeader` follow the same rule.

| Section         | Logical cacheTag           |
| --------------- | -------------------------- |
| Hero            | `anime:detail:{id}`        |
| Characters      | `anime:characters:{id}`    |
| Staff           | `anime:staff:{id}`         |
| Relations       | `anime:sub:{id}:relations` |
| Recommendations | `anime:sub:{id}:recs`      |
| Airing schedule | `anime:sub:{id}:airing`    |
| Tags            | `anime:sub:{id}:tags`      |
| Stats & ranks   | `anime:sub:{id}:stats`     |
| Reviews         | `anime:sub:{id}:reviews`   |

Per-ID tagging means a future need to force-refresh one title's data (e.g., after a correction) never has to touch any other title's cache. Invalidating any one section tag currently drops the whole batch, which is acceptable for a batched read: the next request refills all sections from the same origin call.

Entity profiles are separate cached reads with their own tags, using the same `detail` profile:

| Route                   | Logical cacheTag           |
| ----------------------- | -------------------------- |
| `/staff/{id}`           | `anime:staff:profile:{id}` |
| `/character/{id}`       | `anime:character:{id}`     |
| `/studio/{id}`          | `anime:studio:{id}`        |
| `/anime/{id}/franchise` | `anime:franchise:{id}`     |

They link back into the anime graph: a staff profile lists production and voice roles, a character profile lists appearances and per-title voice actors, and a studio profile lists its main productions.

### 4.8 Prefetch Architecture

`MediaCard` links from `AnimeRelations`/`AnimeRecommendations` use the same default `prefetch="auto"` as everywhere else (§3.10) — no special-casing needed here.

### 4.9–4.10 Streaming & Suspense

One `<Suspense>` per section listed in §4.2, each with its own skeleton sized to that section's real layout (character grid skeleton, staff list skeleton, etc.) — independent streaming per §4.6.

### 4.11 State Management

None — no tabs-as-client-state; if sections are visually tabbed, the tabs are anchor-scroll (`#characters`, `#staff`) rather than client state, so the page stays server-only and deep-linkable to a section.

### 4.12–4.14 Loading, Error, Empty

- Loading: per-section skeletons as above.
- Error: a degraded read is rendered as `SourceErrorPanel` (§1.3) — a failed characters fetch doesn't take down the hero, and the copy names the actual failure kind.
- Empty: sections with zero results render a quiet empty state rather than disappearing, so the layout doesn't visibly shift once data resolves.
- `app/(browse)/anime/[id]/not-found.tsx`: AniList returning no `Media` for the given `id` calls `notFound()` from the hero query — this is exactly the case `catchError`-based boundaries (§1.3) are chosen to not interfere with.

### 4.15 Responsive Behavior

Hero: stacked (banner → cover+title → synopsis) on mobile, side-by-side on desktop. Sections below: single column on mobile, 2–4 column card grids on desktop depending on section.

### 4.16 Accessibility Checklist

- [ ] Hero `<h1>` is the anime title
- [ ] Section headers are real `<h2>`s, anchor-linkable
- [ ] Character/staff cards: `alt` text names the person, not just "photo"
- [ ] Review scores: numeric value exposed to assistive tech, not just a visual bar

### 4.17 SEO Checklist

- [ ] `generateMetadata({ params })`: title = anime's preferred title, description = truncated synopsis, canonical `/anime/{id}`
- [ ] Open Graph image = the anime's banner/cover
- [ ] JSON-LD: `TVSeries` or `Movie` (based on `format`) with `aggregateRating` from `averageScore`

### 4.18 Performance Checklist

- [ ] Hero image `priority`
- [ ] Below-fold section images `loading="lazy"`
- [ ] Reviews/recommendations paginated server-side (`perPage`), not fetched in full and sliced client-side

### 4.19 Animation Opportunities

`view-transition-name: browse-card-{id}` on the hero cover image — continues the same transition name a `MediaCard` used to get here, so the card visually "becomes" the hero rather than a hard cut. Sections crossfade in via `Crossfade` as their Suspense boundaries resolve.

### 4.20 Future Extensibility

Favorite/watchlist toggles, once accounts exist, would be a small `'use client'` leaf added to `AnimeHero` calling a new Server Function — but that's a new phase (per the scope note), not a stub carried in this document.

### 4.21 Folder Structure for This Page

Covered by §1.1.

### 4.22 Architectural Rationale for Next.js 16.5

This page is the clearest case for Stream-over-Block: nothing here should trigger `export const instant = false`. A slightly-stale cached hero streaming in instantly is strictly better UX than making every detail-page navigation wait on seven parallel AniList queries.

### 4.23 Manga detail (`/manga/[id]`)

The manga page is the same detail architecture as anime, with its own cached
batch (`getMangaPageBatch`) and no airing or streaming reads:

- `MediaHero` is shared; for manga it swaps episodes/duration for
  chapters/volumes, shows publishing status, and credits primary authors.
- The About panel holds the full synopsis plus publication dates, chapters,
  volumes, country, source, and author links.
- Characters, staff, relations, stats, tags, reviews, recommendations, and
  links reuse the existing section components. Tags and genres link into the
  manga browse filters.
- `/manga/[id]/franchise` calls `getFranchise(id, "MANGA")` and filters the
  timeline to manga relations.
- JSON-LD uses `Book`; canonical is `/manga/{id}`. Anime relations to manga
  nodes now stay internal through `mediaHref`, and the global review index
  includes both media types.

### 4.24 Manga browse (`/manga/*`)

Manga reuses the browse shell, filter parser, infinite scroll, and Server
Action pagination. The media type is part of the route and of the cache key:

- Collections are `trending`, `popular`, `top100`, `upcoming`, and `newest`
  (`MANGA_COLLECTIONS`); there is no seasonal manga shelf.
- `getBrowseCollection` takes a `MediaType`, sets `type: $type`, and drops
  anime-only arguments (season, episode length). Manga year filters map to
  `startDate_greater/lesser` because manga has no `seasonYear`.
- The sidebar swaps the format vocabulary (`Manga`, `Novel`, `One-shot`) and
  hides Season/Length. Everything else — genre, tag, status, year, origin,
  source, score, popularity, decade, adult — is shared.
- Cache tags and session keys are namespaced (`anime:browse:manga:*`) so the
  same collection name can exist for both types.
- `/search` and the ⌘K palette now return manga alongside anime; manga tags
  and genres link to `/manga/trending?tag=` / `?genre=`.
- The sitemap includes manga collection routes and a capped set of manga
  detail pages.

### 4.25 Public profiles (`/user/[name]`)

Profiles are a read-only view over AniList's public user data:

- `getUserProfile(name)` fetches the profile, statistics, insights (`stats`
  and status/release-year buckets), and favourites in one cached `User`
  request. Aggregates are already computed by AniList, so the page does not
  walk list entries to build them.
- `getUserListBundle(name, type, status, page)` uses `Page.mediaList` rather
  than `MediaListCollection` for the status list—public lists can contain
  thousands of entries, and pagination keeps one page (~25 rows) per cache
  entry keyed by list params—and bundles it with chunk 1 of both custom-list
  collections (extra chunks only if `hasNextChunk` says a large account needs
  them). A cold profile therefore makes two origin calls: the profile bundle
  and the list bundle; tab switches refresh only the list bundle.
- URL params are `type=anime|manga`, `status=current|completed|planning|paused|dropped|repeating`,
  and `page`. Defaults stay out of the URL.
- Private or missing lists render an empty state, not an error. Missing users
  call `notFound()`.
- Profile pages are `noindex`; review author names link to them.
- Cache tags are scoped per user and per list page:
  `anime:user:{name}`, `anime:user:{name}:insights`, and
  `anime:user:{name}:list:{type}:{status}:{page}`.
- Insights use `statuses` and `releaseYears` only. AniList's heavier
  `genres` / `scores` / `formats` aggregates can time out for users with very
  large lists, so they are deliberately not in the profile path.

### 4.26 Additional read-only surfaces

- **Studio catalogs** (`/studio/[id]`): `Studio.media` supports sort, page,
  and `isMain`; the page adds Popular/Top rated/Newest/Oldest, main/all credits,
  and pagination.
- **Genre pages** (`/genre/[genre]`): one request aliases anime and manga
  `Page.media(genre_in:)` results; genre pills link here instead of directly to
  browse filters.
- **Top people** (`/character/top`, `/staff/top`): `Page.characters/staff`
  sorted by `FAVOURITES_DESC`, paginated 50 at a time.
- **Advanced search** (`/search`): typed tabs for anime, manga, characters,
  staff, and studios. Anime/manga results support genre, year, and minimum
  score filters plus pagination; the All tab keeps the original fan-out.
- **Mixed franchises**: `buildFranchiseEntries(..., includeAll)` can include
  both anime and manga; the franchise pages expose an “Anime + manga” toggle.
- **Per-title calendar** (`/anime/[id]/calendar.ics`): one cached read of the
  title's upcoming `airingSchedule`, rendered through the same ICS builder as
  the global airing calendar.

---

## 5. Route: `/airing` — Airing Schedule

### 5.1 UX Goals

A week-at-a-glance view of what's airing, so users can plan what to watch without hunting through individual detail pages.

### 5.2 Page Wireframe Hierarchy

```text
[Site Header]
├── <AiringCalendar />          — Week selector (prev/next), day columns
├── <AiringTimeline />          — Chronological list for the selected day
[Site Footer]
```

### 5.3 Component Tree

`AiringPage (server)` → `AiringCalendar (server, async)` → `AiringTimeline (server, async)` per selected day.

### 5.4 Server / Client Boundary

Server, with one client leaf: the week/day selector needs `onClick` navigation — implemented as `<Link href="/airing?day=...">` (no client state needed at all; the selector is just styled links).

### 5.5 AniList Query Plan

```graphql
query AiringWeek($start: Int, $end: Int) {
  Page(perPage: 50) {
    airingSchedules(airingAt_greater: $start, airingAt_lesser: $end, sort: [TIME]) {
      episode
      airingAt
      media {
        id
        title {
          userPreferred
        }
        coverImage {
          medium
        }
        format
      }
    }
  }
}
```

`$start`/`$end` are Unix timestamps bounding the selected day or week, computed server-side from the `day` search param (defaulting to today). `airingAt_greater`/`airingAt_lesser` and `sort: [TIME]` (a member of `AiringSort`) come straight from the `AiringSchedule` root query's documented filter set.

### 5.6 Cache Architecture

`anime:airing:day:{date}` / `anime:airing:week:{monday}`, `trending` profile — airing times can shift, so this shouldn't sit stale for more than a few minutes.

### 5.7 Prefetch Architecture

Day/week navigation links: default `prefetch="auto"`; the route itself doesn't need `allow-runtime` since the day is a small, bounded set of likely values, not an open-ended filter space.

### 5.8–5.9 Streaming & Suspense

`AiringTimeline` is its own Suspense boundary per day, so switching days doesn't block on the calendar re-rendering.

### 5.10 State Management

None — the selected day lives in the URL (`?day=YYYY-MM-DD`), read via `searchParams` in the server page.

### 5.11–5.13 Loading, Error, Empty

- Loading: timeline skeleton matching a typical day's episode count.
- Error: `ErrorBoundary` around the timeline.
- Empty: "Nothing airing today" — genuinely possible on quiet days, not treated as an error.

### 5.14 Responsive Behavior

Mobile: single scrollable day list with a horizontal day-picker strip. Desktop: full week grid.

### 5.15 Accessibility Checklist

- [ ] Day picker: keyboard-navigable, current day marked with `aria-current="date"`
- [ ] Episode rows: airing time in a machine-readable `<time>` element

### 5.16 SEO Checklist

- [ ] `generateMetadata`: "Anime Airing Schedule — AniNext", canonical `/airing`
- [ ] Not canonicalized per-day — `?day=` variants point back to the bare `/airing` canonical, same reasoning as browse filters (§3.19)

### 5.17 Performance Checklist

- [ ] Cover thumbnails only (`coverImage.medium`), no full detail data needed per row

### 5.18 Animation Opportunities

`Crossfade` around `AiringTimeline` when switching days.

### 5.19 Future Extensibility

Per-user airing reminders/notifications require accounts — out of scope, same as favorites/watchlist.

### 5.20 Folder Structure for This Page

Covered by §1.1.

---

## 6. Shared Infrastructure

### 6.1 GraphQL Client (`lib/anilist.ts`)

The original sketch below is illustrative. The live client has six error kinds (`rate_limited`, `outage`, `graphql`, `network`, `circuit_open`, `busy`) and the admission pipeline described after it.

```ts
import "server-only";

const ENDPOINT = "https://graphql.anilist.co";

export class AniListError extends Error {
  constructor(
    message: string,
    public kind: "rate_limited" | "outage" | "graphql" | "network",
    public retryAfterSeconds?: number,
  ) {
    super(message);
  }
}

export async function anilistFetch<T>(
  query: string,
  variables: Record<string, unknown>,
): Promise<T> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
  });

  if (res.status === 429) {
    const retryAfter = Number(
      res.headers.get("Retry-After") ?? res.headers.get("X-RateLimit-Reset") ?? 30,
    );
    throw new AniListError("AniList rate limit hit", "rate_limited", retryAfter);
  }
  if (res.status === 403) throw new AniListError("AniList API temporarily unavailable", "outage");
  if (!res.ok) throw new AniListError(`AniList request failed (${res.status})`, "network");

  const json = await res.json();
  if (json.errors?.length) throw new AniListError(json.errors[0].message, "graphql");
  return json.data as T;
}
```

AniList's public GraphQL endpoint has no API key. Its budget is currently degraded to **30 requests/minute** (the documented public ceiling is 90), and complex queries can consume more than one unit plus a separate burst limiter. `lib/anilist.ts` therefore implements considerably more than the sketch above:

- **Queueing & priority:** request dedup by query+variables; 3 concurrent slots; two strict FIFO queues — `high` for page data and `low` for speculative work (command-palette type-ahead, sitemap regeneration, and user-typed global/advanced search plus browse queries with a free-text search filter); 300 ms minimum start spacing; a token bucket refilled at the effective limit (default 30, floor 10, ceiling 120) with a 3-token burst. Operations larger than the burst bucket spend the full bucket and carry the remainder as negative token debt, repaid at the refill rate before the next admit.
- **Adaptive limit:** adopt `X-RateLimit-Limit` when it drops (or before any 429), cut to 70% on a 429, recover +5 every two minutes after a success.
- **Quota window & cost learning:** normal 200 responses carry `X-RateLimit-Limit` and `X-RateLimit-Remaining` only; `X-RateLimit-Reset` appears on 429s. If the reset header is missing, `noteQuotaHeaders` holds a local 60 s window from the first observation and starts a fresh one when Remaining rises (or a reset header arrives). AniList charges one quota unit per root selection/alias, so each compiled query seeds its operation cost from the static root count (clamped 1..16); remaining drops within a window refine it upward with smoothing, and the static estimate acts as a floor; a 20% reserve (minimum 1) blocks low-priority work from dipping into the page-read tail.
- **Rate-limit & failure handling:** a shared 429 gate honours `Retry-After` in-line up to 10 s (gates up to 120 s are held; longer waits fail fast as `rate_limited`), jittered retries stay inside a 15 s network budget (7 s per attempt), and a process-local 24 h stale-response cache (64 entries) serves the last good payload for transient failures — never GraphQL errors or 404s.
- **Circuit breaker:** 12 ultimate failures in 30 s opens it for 12 s, doubling to 60 s; after expiry one half-open probe is admitted, and a success closes it. While open, queued requests are rejected with `circuit_open` rather than sent. Identical in-flight calls can still be joined.
- **Observability:** `lib/anilist-metrics.ts` aggregates origin events; `lib/metrics.ts` emits one JSON line per event: sampled `anilist.origin.summary`, immediate `anilist.rate_limited` / `anilist.request_failed` / `anilist.circuit_open`, plus `request.error` from `instrumentation.ts`.

Admission policy is extracted into the pure module `lib/anilist-admission.ts` (`evaluateAdmission` returns admit/wait/reject with combined waits); the scheduler owns only queue selection, timers, metrics, and state commits. Within a priority queue the scheduler skips a waiting head for an eligible successor (no head-of-line blocking) while keeping strict high-over-low priority. Every read in the query layer is `"use cache: remote"`, so origin calls are bounded by cache misses across all users, not by traffic; `rate_limited`/`outage` are converted to typed panels through `safeRead` + `SourceErrorPanel` (§3.15). Contract tests pin cold-render origin-call budgets by loader, query shapes, and the queue priority of speculative reads. The code in `lib/anilist.ts` and `lib/anilist-admission.ts` is authoritative over this sketch.

### 6.2 Fragment Definitions

A shared `MEDIA_CARD_FIELDS` constant (id, title, coverImage, bannerImage, averageScore, popularity, format, episodes, status, season, seasonYear, genres, description, studios) is interpolated into every query that renders a card — the homepage and all six browse collections — so the grid and the home sections always ask for the same shape. Detail-page relations use their own slimmer fragment on purpose (see §4.5).

### 6.3 Cache Tag Contract (`features/anime/anime-cache.ts`)

`ANIME_CACHE` in `features/anime/anime-cache.ts` is the single place cache-tag strings are built. It now covers the full read surface: browse collections (namespaced per media type + filter hash), home, tags, external sources, genre/country/format/source/year/decade landings, recommendations, search and search queries, reviews and media reviews, activity/threads, cast/episodes/reviews pages, rankings, birthdays, popular people, public users (profile, insights, lists, stats, custom lists, favourites pages), detail/characters/staff/character profile/studio profile/studio media, sub-sections, and airing windows. `tests/anime-cache.test.ts` pins the literal strings, so renaming a tag is a cache-contract change, not a refactor. The app is read-only: tags exist for completeness and future writes, and expiry (`cacheLife`) is the only invalidation path today.

### 6.4 Type Definitions (`features/anime/types/anime.ts`)

```ts
export interface MediaTitle {
  romaji?: string;
  english?: string;
  native?: string;
  userPreferred?: string;
}
export interface MediaCoverImage {
  extraLarge?: string;
  large?: string;
  medium?: string;
}
export interface Studio {
  id: number;
  name: string;
  siteUrl?: string;
}

export interface Media {
  id: number;
  idMal?: number;
  title: MediaTitle;
  coverImage: MediaCoverImage;
  bannerImage?: string;
  description?: string;
  format?: string;
  status?: string;
  episodes?: number;
  duration?: number;
  season?: string;
  seasonYear?: number;
  genres: string[];
  averageScore?: number;
  popularity?: number;
  favourites?: number;
  studios?: { nodes: Studio[] };
}

export type AnimeCollection =
  | "trending"
  | "popular"
  | "top100"
  | "upcoming"
  | "alltimepopular"
  | "seasonal";

export interface AnimeFilters {
  genre?: string[];
  format?: string[]; // → format_in
  status?: string[]; // → status_in
  season?: string;
  year?: number;
  country?: string; // → countryOfOrigin
  search?: string;
  isAdult?: boolean;
}
```

### 6.5 URL model (`lib/slug.ts`, `lib/collection-routes.ts`, `features/anime/lib/facets.ts`)

- Collection URLs stay public and clean: `/anime/{collection}` and `/manga/{collection}` are rewritten in `next.config.ts` `beforeFiles` onto `app/(browse)/{anime|manga}/collections/[collection]/page.tsx`; direct hits on the nested path 308 to the clean path. `/anime` and `/manga` 308 to `trending` via `next.config.ts`.
- Ids are identity; slugs are cosmetic. `/anime/[id]/[slug]` and `/manga/[id]/[slug]` serve both the readable title slug (`/anime/21/one-piece`) and the reserved subpages `cast`, `episodes`, `franchise`, `reviews`; reserved-word/slug rules live in `lib/slug.ts` and `features/anime/lib/media-subpages.ts`. Bare `/{anime|manga}/[id]` still resolves; canonical metadata, links, and the sitemap use the slug. Entity profiles use `/character|staff|studio/[id]/[slug]` (bare `[id]` also resolves); user tabs use `/user/[name]/[tab]`.
- Facet landings share one route: `app/(browse)/(landing)/[facet]/[value]/page.tsx` serves `genre`, `country`, `format`, `source`, `year`, `decade`, and `tag`, with vocabulary, parsing, and canonical metadata in `features/anime/lib/facets.ts`.
- Route groups `(browse)`, `(community)`, `(people)`, `(landing)` are organizational only and do not affect URLs.

---

---

## 7. Verification Checklist

- [ ] `app/**/page.tsx` files import only feature components + `Suspense`/`ErrorBoundary` — never `anime-queries` directly
- [ ] Every collection page is synchronous; `searchParams.then()`, never `await searchParams`
- [ ] `FilterPanel`, `SearchBar`, `CollectionNav` read the URL via `useSearchParams()`/`usePathname()` themselves — **none of them receive `searchParams` as a server-passed prop** (`ActiveFilters` receives already-parsed `AnimeFilters`, not the raw route prop)
- [ ] `AnimeResults`/`MediaGrid`/`AnimeHero` etc. own their `*Skeleton` in the same file, defined last
- [ ] `anime-queries.ts` starts with `import 'server-only'`
- [ ] There is no `anime-actions.ts` and no `FavoriteButton` anywhere in the tree
- [ ] Every `getBrowseCollection`/detail-section read is `"use cache: remote"` with global + collection/id-scoped `cacheTag`s and a named `cacheLife`
- [ ] Every cache tag is built through `ANIME_CACHE`; `tests/anime-cache.test.ts` pins the exact strings
- [ ] No `"use cache"` body reads the clock: `today`, the home bucket and the current season arrive as arguments, and `getCollectionConfig` rejects `popular` without a caller-resolved season
- [ ] Studio and character catalogs stay in catalog mode (`?studio=<id>` / `?character=<id>` via their `*.media` connections in `browse.ts`), not a direct `Media` filter arg; other filters pause in catalog mode
- [ ] `/anime` and `/manga` 308 to `trending` via the `next.config.ts` redirects; direct hits on `/{anime|manga}/collections/[collection]` 308 to the clean public path
- [ ] Detail routes keep the numeric id as identity and validate the trailing segment with `media-subpages.ts`/`slug.ts`; bare `[id]` URLs still resolve and canonical metadata uses the slug
- [ ] `top100`'s sentinel disables itself at 100 loaded items
- [ ] `renderBrowsePage` / `BrowsePaginator` return and accumulate rendered RSC nodes, not raw JSON re-rendered client-side
- [ ] `cacheComponents: true` and `partialPrefetching: true` are both set in `next.config.ts`
- [ ] Exactly one route sets `export const instant = false`: `/airing`, which renders nothing and always redirects. Everything else Streams or Caches.
- [ ] Rate-limit/outage errors from AniList surface a distinct message from "no results" — this needs `safeRead` + `SourceErrorPanel`, **not** a `catchError` boundary alone (see §1.3)
- [ ] AniList fetch priority: page data is high; speculative reads (palette search, sitemap, typed global/advanced search, browse free-text search) pass `"low"`; `tests/origin-budget.test.ts` pins this
- [ ] Quota headers: normal 200 responses carry Limit + Remaining only, `X-RateLimit-Reset` appears on 429s; quota tests do not require a reset header on 200s (`tests/anilist.test.ts`)
- [ ] When the circuit breaker opens, requests already in the queues are rejected with `circuit_open` rather than dispatched
- [ ] Cookie-derived output (season from `tz_offset`) stays inside Suspense dynamic holes; the public `Vercel-CDN-Cache-Control` headers cache only the static PPR shell (see `OPERATIONS.md`)
- [ ] Browser code never calls AniList directly; `connect-src` is self + Vercel vitals (`tests/content-security-policy.test.ts`)
- [ ] `bun run verify` and `bun run build && bun run verify:build` pass; browser checks are run locally/manually via `bun run e2e:smoke` / `bun run audit:a11y` (not in CI)

---

## 8. Build Order

1. Scaffold — Next 16.4 (now 16.5), `cacheComponents`/`partialPrefetching` flags, Tailwind v4 tokens, shadcn/ui base.
2. `lib/anilist.ts` + fragments — verify a raw trending query against the live API before wiring the app.
3. `features/anime/anime-queries.ts` for `trending` only, plus `collection-config.ts` and `anime-cache.ts`.
4. `/anime/trending` end-to-end: `AnimeResults`/`MediaGrid`/`MediaCard` + skeletons, `permanentRedirect` from `/anime`. Drive CLS to zero here before replicating.
5. Remaining four collection routes — season/next-season math (studio filtering deliberately not stubbed; see §3.22).
6. `SearchBar`/`FilterSidebar` read `useSearchParams()` directly per §3.6; `ActiveFilters` receives the parsed filters and keeps only the remove/clear actions.
7. `BrowsePaginator` + `renderBrowsePage` Server Function + `InfiniteScrollSentinel`, Top100 cap.
8. `CollectionNav` + `HoverPrefetchLink`, route-template shell prefetching, `Crossfade`/`PageTransition` wiring.
9. Homepage (§2), reusing every browse component.
10. Detail page (§4) — query splitting, per-section Suspense.
11. Airing page (§5).
12. SEO pass — `generateMetadata` everywhere, OG images, JSON-LD.
13. Resilience pass — `catchError` boundaries, rate-limit backoff, empty states, a11y audit, Instant Insights clean run across every route.
