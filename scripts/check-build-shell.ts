import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Post-build smoke check for every prerendered/partial route shell.
 *
 * These routes must ship a non-empty instant shell with the site chrome and a
 * shaped skeleton — the instant UI is the whole point of the app's navigation
 * model, and the easiest way to lose it is to await `params` or `searchParams`
 * in a page instead of composing `params.then()` inside `<Suspense>`. That
 * mistake turned `/character/[id].html` into a 0-byte file once already, so
 * this guard covers every dynamic template plus the public collection and
 * community shells.
 *
 * Intentionally not listed:
 *   - `/airing` is a redirect (`instant = false`) and has no shell by design.
 *   - `/airing/[day]` is a blocking dynamic route (`instant = false`): day
 *     switches keep the old lineup on screen until the new day resolves
 *     instead of flashing the full-page skeleton. Its layout header is static.
 *
 * No browser or e2e framework needed: the generated HTML *is* the shell.
 */
const ROOT = process.cwd();

const BASE_MARKERS = ['aria-hidden="true"', "shimmer", "Skip to content"] as const;

function shell(path: string, extraMarkers: readonly string[] = []) {
  return { path, markers: [...BASE_MARKERS, ...extraMarkers] };
}

const SHELLS = [
  // Dynamic route templates with unresolved params.
  shell("app/[facet]/[value].html", ['aria-label="Loading anime results"']),
  shell("app/anime/[id].html", [
    'data-testid="anime-hero-skeleton"',
    'data-testid="anime-detail-skeleton"',
  ]),
  shell("app/anime/[id]/[slug].html"),
  shell("app/anime/collections/[collection].html"),
  shell("app/manga/[id].html", ['data-testid="anime-hero-skeleton"']),
  shell("app/manga/[id]/[slug].html"),
  shell("app/manga/collections/[collection].html"),
  shell("app/character/[id].html"),
  shell("app/character/[id]/[slug].html"),
  shell("app/staff/[id].html"),
  shell("app/staff/[id]/[slug].html"),
  shell("app/studio/[id].html"),
  shell("app/studio/[id]/[slug].html"),
  shell("app/review/[id].html"),
  shell("app/thread/[id].html"),
  shell("app/user/[name].html"),
  shell("app/user/[name]/[tab].html"),

  // Concrete public collection shells (static routes).
  shell("app/anime/trending.html", [">Trending</h1>"]),
  shell("app/anime/popular.html"),
  shell("app/anime/top100.html", [">Top 100</h1>"]),
  shell("app/anime/upcoming.html"),
  shell("app/anime/alltimepopular.html"),
  shell("app/anime/seasonal.html"),
  shell("app/manga/newest.html"),
  shell("app/manga/trending.html"),
  shell("app/manga/popular.html"),
  shell("app/manga/top100.html"),
  shell("app/manga/upcoming.html"),

  // Community, search, and people partial shells.
  shell("app/activity.html"),
  shell("app/rankings.html"),
  shell("app/recommendations.html"),
  shell("app/reviews.html", [">Reviews</h1>"]),
  shell("app/search.html", [">Search</h1>"]),
  shell("app/threads.html", [">Threads</h1>"]),
  shell("app/character/top.html"),
  shell("app/staff/top.html"),
  shell("app/studio/top.html"),
] as const;

const failures: string[] = [];

for (const { path, markers } of SHELLS) {
  const file = join(ROOT, ".next", "server", path);
  if (!existsSync(file)) {
    failures.push(`${path}: shell HTML was not generated`);
    continue;
  }
  const size = statSync(file).size;
  if (size < 1_000) {
    failures.push(`${path}: shell is only ${size} bytes`);
    continue;
  }
  const html = readFileSync(file, "utf8");
  for (const marker of markers) {
    if (!html.includes(marker)) failures.push(`${path}: missing shell marker ${marker}`);
  }
}

if (failures.length > 0) {
  console.error("Shell smoke check failed:\n");
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log(
  `Shell smoke check OK: ${SHELLS.length} dynamic/public route shells are non-empty and shaped.`,
);
