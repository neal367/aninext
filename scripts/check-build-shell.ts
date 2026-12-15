import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Lightweight post-build smoke check for the two routes with unresolved
 * dynamic params. Their fallback shells must be prerendered and must keep the
 * neutral header/skeleton markup — the instant UI is the whole point of the
 * app's navigation model, and these are the routes most likely to lose it.
 *
 * No browser or e2e framework needed: the generated HTML *is* the shell.
 */
const ROOT = process.cwd();

const SHELLS = [
  {
    path: "app/anime/[id].html",
    markers: ['aria-hidden="true"', 'data-testid="anime-hero-skeleton"', "Skip to content"],
  },
  {
    path: "app/anime/collections/trending.html",
    markers: ['aria-hidden="true"', ">Trending</h1>", "shimmer", "Skip to content"],
  },
  {
    path: "app/airing/[day].html",
    markers: ['aria-hidden="true"', ">Schedule</h1>", "shimmer", "Skip to content"],
  },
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

console.log("Shell smoke check OK: dynamic routes have non-empty instant shells.");
