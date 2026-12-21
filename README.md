<div align="center">

# AniNext

An anime and manga discovery platform on [Next.js 16.5](https://nextjs.org/blog/next-16-5) — a fast, cinematic live TV guide over the [AniList GraphQL API](https://docs.anilist.co/).

[**Live demo →**](https://ani-next.vercel.app)

</div>

---

## Features

- **[Cache Components](https://preview.nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents)** — every server read is marked `"use cache: remote"` with a named `cacheTag` and a `cacheLife` profile (`trending` / `home` / `static` / `airing` / `detail` / `max`), so repeated visits come from cache until a profile expires. Profiles balance freshness against longevity: short refresh windows keep volatile reads current (trending/airing every 30 min, home hourly, detail every 6 h) while long expiry and CDN `stale-while-revalidate` tails keep serving the last good payload through an AniList outage. The site is read-only, so expiry is the only invalidation path. Next 16.5 also carries those remote-cache entries across deployments when the cached function and its dependencies are unchanged, so a deploy doesn't re-hit AniList's 30 req/min ceiling. Finished and cancelled titles use the daily `static` profile after fetch, so long-tail detail pages refresh far less often than airing ones.
- **[Partial Prefetching](https://nextjs.org/docs/app/guides/adopting-partial-prefetching)** — Next.js prefetches one shared shell per route template, so a grid of 40 anime cards costs a single shell prefetch and every navigation commits instantly.
- **[Hover-triggered prefetch](https://nextjs.org/docs/app/guides/prefetching#hover-triggered-prefetch)** — `HoverPrefetchLink` defers a link's deep prefetch until pointer, focus, or touch intent, so the six collection tabs and "See all" links stay cheap instead of prefetching every destination on render.
- **[Server Functions that return rendered RSC](https://nextjs.org/docs/app/getting-started/mutating-data)** — infinite scroll never ships raw JSON: a `'use server'` action renders the next page of cards on the server and hands the client ready-to-append React nodes, keeping `MediaCard`/`MediaGrid` 100% server components.
- **CSS-only card previews** — hover synopses are rendered on the server and revealed with CSS, so result grids ship no per-card client islands.
- **[React Compiler](https://react.dev/learn/react-compiler)** in annotation mode memoizes components and hooks automatically, so hot paths need no manual `useMemo`/`useCallback`.
- **[View Transitions](https://nextjs.org/docs/app/guides/view-transitions)** — a `Crossfade` wrapper animates Suspense reveals, appended browse pages, and day switches on the airing schedule.
- **Cast & voices** — the anime detail page shows both Japanese and English voice casts with a language toggle, expands from 8 to the full 25-row cast/crew, and links every character, voice actor, staff member, and studio into its own profile.
- **Entity profiles** — `/staff/[id]`, `/character/[id]`, and `/studio/[id]` pages with anime and manga credits, voice roles, birthdays, hometowns, and studio catalogs, all cached and linked back into the media graph.
- **Readable detail URLs** — detail canonicals and internal links embed a title/name slug after the numeric id (`/anime/21/one-piece`, `/character/40/monkey-d-luffy`); bare `/{anime|manga}/[id]` URLs still resolve, and anime/manga subpages (`cast`, `episodes`, `franchise`, `reviews`) keep their existing `/{anime|manga}/[id]/[section]` URLs.
- **Tags & global search** — a searchable tag picker with `?tag=` filters and `/tag/{name}` landing pages, plus a `/search` page and ⌘K palette that search anime, manga, characters, staff, and studios.
- **Advanced filters** — sort by trending/popular/score/date/title/favourites/updated (plus episodes/duration for anime, chapters/volumes for manga), and narrow by score and popularity ranges, length (episodes for anime, chapters for manga), multi-select source material, decade, minimum tag relevance, licensed-by streaming provider (Crunchyroll, Netflix, … via `licensedById_in`), and genre/tag/format/status exclusions (`genre_not_in`/`tag_not_in`/`format_not_in`/`status_not_in`).
- **Studio/character catalogs** — sidebar type-aheads (`?studio=<id>` / `?character=<id>`) browse one studio's or character's full catalog through their media connections; sort still applies, other filters pause in catalog mode.
- **Franchise watch order** — `/anime/[id]/franchise` walks the full transitive relation graph (bounded BFS: depth ≤3, earliest 25 titles, parallel cached waves) into a chronological timeline with the current title marked in place, so mid-chain entries like a single movie still reach the whole franchise.
- **Manga detail pages** — `/manga/[id]` with chapters, volumes, publication dates, primary authors, the full synopsis, characters, staff, stats, tags, reviews, recommendations, and a chronological `/manga/[id]/franchise` read order. Anime relations now link manga entries internally instead of leaving for AniList.
- **Manga browse** — `/manga/trending`, `/manga/popular`, `/manga/top100`, `/manga/upcoming`, and `/manga/newest`, with the same infinite scroll, sort, genre/tag, format, status, year/decade, origin, source, score, and popularity filters as anime. Manga tags and genres link straight into these collections.
- **Reviews & rankings** — a global review index for anime and manga, full review pages with Markdown bodies, and seasonal top-rated/popular/next-season rankings for both anime and manga (manga seasons use start-date windows, since manga has no `seasonYear`), plus `/year/[year]` and `/decade/[decade]` release archives.
- **Community** — a global activity feed (`/activity`, text posts + list updates) and AniList forum threads (`/threads`, `/thread/[id]` with nested replies), plus per-user activity at `/user/[name]/activity`. Bodies render through the safe Markdown pipeline, never AniList's unsanitised HTML conversion.
- **Public profiles** — `/user/[name]` with AniList stats, favourites (plus a paginated `/user/[name]/favourites` page across all five groups), sortable public anime/manga lists (recently updated, your score, progress, title, popularity) showing notes, rewatches, and start/finish dates, and custom named lists from `MediaListCollection`. Review authors link straight to their profiles.
- **Profile insights** — list-status and release-year breakdowns for both anime and manga, a 26-week activity heatmap from `User.stats.activityHistory`, and favoured genres/tags plus most-watched voice actors, staff, and studios, rendered as compact bars beside the profile stats.
- **Studio catalogs** — `/studio/[id]` productions now sort by popularity, score, or release date, page 24 at a time, and switch between main productions and all credits.
- **Genre pages** — `/genre/[genre]` landing pages with top anime and manga picks, linked from every genre pill.
- **Facet landings + recommendation pairs** — `/country/[code]`, `/format/[format]`, and `/source/[source]` landings mirror the genre pages across the full country/format/source vocabularies (and join the sitemap); `/recommendations` ranks community pairs by votes, anchored per title via `?media=` from detail pages.
- **Top people** — `/character/top`, `/staff/top`, and `/studio/top` rank the most-favourited characters, staff, and studios, with pagination.
- **Advanced search** — `/search` now has All / Anime / Manga / Characters / Staff / Studios / Users tabs, plus genre, year, score, format, status, and sort filters and pagination for typed results. The ⌘K palette and global search cover users too.
- **Homepage manga + community rails** — the hourly home feed now also carries trending manga and top-rated reviews in the same single batched request, rendered as a manga mosaic and a “From the community” review section.
- **Mixed franchise view** — franchise timelines can include anime and manga together, not just the current media type.
- **Per-title calendar** — airing anime detail pages offer an `.ics` feed containing that show’s upcoming episodes.
- **Daily extras** — a “Today’s birthdays” rail, full external-links panel, alternative titles, source material, and a 30-day trend sparkline on detail pages.
- **Full detail depth** — end dates, country of origin, licensed badge, weighted score, and a MyAnimeList cross-link (`idMal`) in the hero; a per-episode score-progression chart and recommendation vote counts in Stats; voice casts in Japanese and English on detail pages, and all eight AniList-permitted dub languages on the full cast page (AniList caps aliased fields at eight per selection set), with toggles only offering languages that have credits.
- **Per-title sub-pages** — `/anime/[id]/reviews` and `/manga/[id]/cast` paginate past the detail batch caps (3 reviews, 25 cast), `/anime/[id]/episodes` lists every streaming episode plus the upcoming airing schedule (falling back to linked streaming sites when AniList has no per-episode entries), and character profiles now show height and English voice credits.
- **Airing calendar** — a downloadable `.ics` feed of the next seven days from the airing schedule.
- **[Timezone-aware airing schedule](ARCHITECTURE.md#5-route-airing--airing-schedule) — the `/airing` page is a time-axis TV guide**: hour bands, a sticky day rail with real per-day release counts, episode progress bars, first-class streaming links, and a pulsing `NOW` marker. Every time renders in the visitor's UTC offset (resolved from a cookie, URLs stay clean dates), so the schedule always matches the viewer's timezone.

## Getting started

No database and no API key — AniList's public GraphQL endpoint needs neither. Just:

```bash
bun install
bun run dev
```

Open [http://localhost:3000](http://localhost:3000). The homepage, six browse collections (`/anime/trending`, `/anime/popular`, `/anime/top100`, `/anime/upcoming`, `/anime/alltimepopular`, `/anime/seasonal`), anime detail pages, staff/character/studio profiles, tag pages, global search, reviews, seasonal rankings, and the airing schedule all read live AniList data.

## Next 16.5 tooling

```bash
bun run analyze     # next build --analyze: production bundle report
bun run check:ark   # verify ArkType definitions are precompilable
bun run check:graphql  # opt-in: validate queries against live AniList schema (network)
bun run update:graphql-schema  # refresh tests/fixtures/anilist-schema.json from live AniList
bun run verify      # types, lint, ArkType, layers, unit tests, format
bun run test:coverage  # Bun test coverage report
bun run build && bun run verify:build  # production build + shell log checks
bun run check:size  # local client-bundle gzip budget against the latest build
bun run dev         # Request Insights is enabled for dev requests
bun run e2e:smoke   # Playwright smoke suite with local fake AniList fixtures (needs a build)
bun run audit:a11y  # Playwright + axe WCAG audit across desktop + mobile projects (needs a build)
```

`experimental.requestInsights` records per-request server timelines in the Next.js DevTools overlay; `bun run analyze` writes the bundle report from the same compilation as the production build.

## Observability

- Vercel Analytics and Speed Insights are deferred to the browser, so they never enter the static shell or compete with first paint.
- OpenTelemetry is registered through `@vercel/otel` in `instrumentation.ts` for Vercel Tracing; the AniList scheduler emits custom `anilist.queue`, `anilist.attempt`, and `anilist.stale_fallback` spans (server-only, no client bundle).
- Server errors and AniList origin signals are structured `[metric]` JSON lines (one event per line), so they show up in Vercel runtime logs without an SDK or client bundle:
  - `request.error` — captured server/route errors via `instrumentation.ts` (includes route path and error digest). Set `ERROR_REPORT_URL` (and optionally `ERROR_REPORT_TOKEN`) to also POST the payload to an external collector.
  - `anilist.origin.summary` — bounded to at most one line per 30 s or 50 origin requests per instance, with requests, dedup hits, stale fallback hits, retries, 429 retries, quota blocks/defers, priority blocks, failures, timeouts, circuit opens, latency, local/server limits, and per-operation counts/latency.
  - `anilist.rate_limited`, `anilist.request_failed`, `anilist.circuit_open` — immediate warn/error events for upstream pressure and breaker transitions.
- Good alert candidates in Vercel logs: `anilist.circuit_open`, `anilist.rate_limited`, and `request.error`. See [OPERATIONS.md](OPERATIONS.md) for the Firewall rate-limit rule, alert thresholds, and PPR cache invariants.
- `"use cache: remote"` hit/miss accounting is provided by Vercel Runtime Cache; there is no self-hosted cache handler in this app. Origin calls logged above correspond to remote-cache misses or background refreshes.
- On Vercel, successful raw AniList payloads are also mirrored for 24 hours in Vercel Runtime Cache, so a cold instance or new deploy can serve the last good response when a transient origin failure hits. Outside Vercel only the process-local fallback exists.
- Server Action protection fails closed on Vercel if BotID verification throws (logged as `read_action.verification_failed`); in local/non-Vercel development it fails open because the BotID challenge endpoint does not exist there.

## Stack

- **[Next.js 16.5](https://nextjs.org/)**: App Router, Cache Components, Server Functions, Instant Navigations
- **[React 19](https://react.dev/)** with React Compiler: Suspense, `use()`, View Transitions
- **[Geist Serif](https://vercel.com/font)** as the single typeface for editorial UI and tabular metadata
- **[TypeScript](https://www.typescriptlang.org/)** with `strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, and `erasableSyntaxOnly`
- **[ArkType](https://arktype.io/)** for runtime validation of AniList responses, precompiled at build time with `@ark/aot`
- **[Tailwind CSS v4](https://tailwindcss.com/)**
- **[shadcn/ui](https://ui.shadcn.com/)** on **[Base UI](https://base-ui.com/)**
- **[AniList GraphQL](https://docs.anilist.co/)** — read-only data source; no auth, no mutations
- **[Bun 1.5](https://bun.com/blog/bun-v1.5)** runtime with its built-in linter and formatter (`bun lint`, `bun fmt`)

## Architecture

The full build plan and its invariants live in [ARCHITECTURE.md](ARCHITECTURE.md): a pyramid-layered, feature-sliced RSC layout — `lib/` foundation at the base, shared UI above it, `features/anime/` domain slices (queries/schemas/types data layer under grouped components) in the middle, `app/` routes composing at the apex — with layer direction enforced by `bun run check:layers`, synchronous pages that compose `<Suspense>` boundaries, a shared cache-tag contract, and a verification checklist for new work.
