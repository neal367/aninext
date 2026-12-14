<div align="center">

# AniNext

An anime discovery and airing platform on [Next.js 16.5](https://nextjs.org/blog/next-16-5) — a fast, cinematic live TV guide over the [AniList GraphQL API](https://docs.anilist.co/).

[**Live demo →**](https://ani-next.vercel.app)

</div>

---

## Features

- **[Cache Components](https://preview.nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents)** — every server read is marked `"use cache: remote"` with a named `cacheTag` and a `cacheLife` profile (`trending` / `home` / `static` / `airing` / `detail` / `max`), so repeated visits come from cache until a profile expires. The site is read-only, so expiry is the only invalidation path. Next 16.5 also carries those remote-cache entries across deployments when the cached function and its dependencies are unchanged, so a deploy doesn't re-hit AniList's 30 req/min ceiling.
- **[Partial Prefetching](https://nextjs.org/docs/app/guides/adopting-partial-prefetching)** — Next.js prefetches one shared shell per route template, so a grid of 40 anime cards costs a single shell prefetch and every navigation commits instantly.
- **[Hover-triggered prefetch](https://nextjs.org/docs/app/guides/prefetching#hover-triggered-prefetch)** — `HoverPrefetchLink` defers a link's deep prefetch until pointer, focus, or touch intent, so the six collection tabs and "See all" links stay cheap instead of prefetching every destination on render.
- **[Server Functions that return rendered RSC](https://nextjs.org/docs/app/getting-started/mutating-data)** — infinite scroll never ships raw JSON: a `'use server'` action renders the next page of cards on the server and hands the client ready-to-append React nodes, keeping `MediaCard`/`MediaGrid` 100% server components.
- **CSS-only card previews** — hover synopses are rendered on the server and revealed with CSS, so result grids ship no per-card client islands.
- **[React Compiler](https://react.dev/learn/react-compiler)** in annotation mode memoizes components and hooks automatically, so hot paths need no manual `useMemo`/`useCallback`.
- **[View Transitions](https://nextjs.org/docs/app/guides/view-transitions)** — a `Crossfade` wrapper animates Suspense reveals, appended browse pages, and day switches on the airing schedule.
- **[Timezone-aware airing schedule](ARCHITECTURE.md#5-route-airing--airing-schedule) — the `/airing` page is a time-axis TV guide**: hour bands, a sticky day rail with real per-day release counts, episode progress bars, first-class streaming links, and a pulsing `NOW` marker. Every time renders in the visitor's UTC offset (resolved from a cookie, URLs stay clean dates), so the schedule always matches the viewer's timezone.

## Getting started

No database and no API key — AniList's public GraphQL endpoint needs neither. Just:

```bash
bun install
bun run dev
```

Open [http://localhost:3000](http://localhost:3000). The homepage, six browse collections (`/anime/trending`, `/anime/popular`, `/anime/top100`, `/anime/upcoming`, `/anime/alltimepopular`, `/anime/seasonal`), anime detail pages, and the airing schedule all read live AniList data.

## Next 16.5 tooling

```bash
bun run analyze     # next build --analyze: production bundle report
bun run check:ark   # verify ArkType definitions are precompilable
bun run dev         # Request Insights is enabled for dev requests
```

`experimental.requestInsights` records per-request server timelines in the Next.js DevTools overlay; `bun run analyze` writes the bundle report from the same compilation as the production build.

## Observability

- Vercel Analytics and Speed Insights are deferred to the browser, so they never enter the static shell or compete with first paint.
- Server errors are logged as one structured JSON line per request. Set `ERROR_REPORT_URL` (and optionally `ERROR_REPORT_TOKEN`) to also POST that payload to an external collector.

## Stack

- **[Next.js 16.5](https://nextjs.org/)**: App Router, Cache Components, Server Functions, Instant Navigations
- **[React 19](https://react.dev/)** with React Compiler: Suspense, `use()`, View Transitions
- **[Geist Serif](https://vercel.com/font)** as the single typeface for editorial UI and tabular metadata
- **[TypeScript](https://www.typescriptlang.org/)** with `strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, and `erasableSyntaxOnly`
- **[ArkType](https://arktype.io/)** for runtime validation of AniList responses, precompiled at build time with `@ark/aot`
- **[Tailwind CSS v4](https://tailwindcss.com/)**
- **[shadcn/ui](https://ui.shadcn.com/)** on **[Base UI](https://base-ui.com/)**
- **[AniList GraphQL](https://docs.anilist.co/)** — read-only data source; no auth, no mutations
- **[Bun](https://bun.sh/)** runtime, **[oxlint](https://oxc.rs/)** + **[oxfmt](https://oxc.rs/)** for lint and formatting

## Architecture

The full build plan and its invariants live in [ARCHITECTURE.md](ARCHITECTURE.md): a feature-sliced RSC layout (`features/anime/` owns every query, cache tag, and component), synchronous pages that compose `<Suspense>` boundaries, a shared cache-tag contract, and a verification checklist for new work.
