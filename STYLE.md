# AniNext UI System

A quiet, editorial anime index. Near-black surfaces, warm ivory type, one vermilion signal, and large artwork. The interface should feel like a film programme, not a dashboard.

## Direction

- **Base:** `#060606` with graphite surfaces and hairline borders.
- **Type:** **Geist Serif is the only typeface** — body, headings, navigation, buttons, metadata, times, and scores. The family ships a single 400 weight and no italic cut, so bold/italic are never synthesised: hierarchy comes from scale, case, tracking, and colour. Numeric runs use lining tabular figures (`font-mono` labels get them by default; add `tabular-nums` for serif numerals).
- **Accent:** vermilion (`#ff5433`) for live state, active marks, scores, and small signals. Never as a large fill.
- **Shape:** 2–3px radii. No pills, no heavy shadows, no rounded cards.
- **Space:** generous vertical rhythm; section headers are rules, not boxes.
- **Copy:** one label and one action where possible. Remove marketing lines and duplicated metadata.

## Type scale

Legibility floor: nothing goes below 11px. 11px is the micro tier for compact
badges, chart captions, tiny cover placeholders, and the airing hour strip.

- **12px** — tracked uppercase labels: eyebrows, nav, section actions, chip text
- **13px** — metadata runs: format, year, episode counts, counts, captions
- **14px** — dense list titles (relations, cast, episodes)
- **15px** — body copy and synopses (`leading-7`)
- **18px** — card titles, ledger titles
- **Display** — section headings and hero titles stay fluid (`clamp`); they carry
  the page, everything else stays quiet. Tighten display tracking, but keep
  leading at 1.03+ (and 1.15 for line-clamped titles) so Geist Serif's deep
  descenders are never clipped by `overflow: hidden`.

Contrast: body text is `--foreground`; metadata is the solid
`--muted-foreground` token — do not fade it with an opacity suffix. Text over
artwork may use `text-white/75` or stronger, never below 70%.

## Layout

- Fluid rail up to `1760px`; do not center every route into a narrow column.
- Home: full-bleed featured hero, then numbered editorial sections (`01 Trending`, `02 This season`, `03 Tonight`, `04 Top 100`, `05 Trending manga`, `06 Coming soon`, `07 From the community`, `08 By mood`). Trending keeps its lead poster and auto-scrolls the numbered ledger vertically; This season keeps its lead poster and auto-scrolls the other covers horizontally. Poster, upcoming and review sections use horizontal snap rails so long surfaces stay browsable without a wall of cards.
- Browse: serif page title, quiet collection tabs, search, 240–260px filter rail, 5-column result grid.
- Detail: art-led hero with a serif title, then sparse watch / cast / related sections.
- Airing: serif page title, sticky day rail, hour-band timeline with a live marker.
- Mobile: recomposed one-column layouts, horizontal rails, fixed bottom navigation.

## Components

- `MediaCard`: borderless cover, serif title, mono metadata, CSS-only hover synopsis. No client JS.
- `ScrollRail`: native horizontal snap scrolling with peeking cards, keyed arrow controls, keyboard paging, edge fades, and a slim progress thumb. Home rails set `autoLoop` for a slow seamless drift on a duplicated compositor transform track (not native scroll offsets, which step at fractional device pixels); it pauses on hover, focus, horizontal wheel/drag interaction, hidden tabs, offscreen position, and `prefers-reduced-motion`, with a compact play/pause control keeping motion user-controllable. Prefer it over sparse static grids on home and detail recommendation surfaces.
- `TrendingIndex`: one large still plus a numbered title ledger.
- `SeasonMosaic`: one large poster and four quiet covers.
- `RankingList`: a two-column ranked ledger with no card chrome.
- `UpcomingStrip`: wide cinematic anticipation cards.
- `SectionHeader`: index + serif title + one action.
- `AnimeHero`: immersive banner/cover identity block with a shared cover morph. Hero facts use labeled pairs (Source, Release, Country, Studio, Licensed) beneath a compact status/summary line; upcoming titles read as expected dates rather than "Ended …".
- `DetailSidebar`: quiet ruled right rail on detail pages with compact serif section headings, hairline dividers, and single-line empty states; keep sidebar panels unboxed so they never compete with the primary column.
- `AiringTimeline`: hour bands, live marker, hairline rows, thin episode progress.
- `ViewTransition`: shared cover morph from browse cards into the detail hero.

## Rules

- Keep actions literal: `Open title`, `All trending`, `Full season`, `Full ranking`.
- One hierarchy: score, live state, and rank only when meaningful.
- Preserve visible focus rings and `prefers-reduced-motion` behavior.
- Do not add marketing copy, eyebrows, or descriptive paragraphs to sections.
- Keep hover previews CSS-only. Do not reintroduce per-card client components.
- Keep server reads in feature queries and client boundaries at interactive leaves.
- Use `<Suspense>` per section and keep the static shell free of data reads.
- Verify layouts at 375px, 768px, 1024px, and 1440px.
