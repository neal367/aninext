import { describe, expect, test } from "bun:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * Static guardrails for the Next.js App Router architecture:
 * pages compose synchronous shells and own Suspense boundaries, features own
 * reads/skeletons, and route props become plain values at the boundary.
 */
const ROOT = process.cwd();
const SOURCE_EXTENSIONS = [".ts", ".tsx"];

function* walk(directory: string): Generator<string> {
  for (const entry of readdirSync(directory)) {
    if (entry === "node_modules" || entry === ".next" || entry === ".git") continue;
    const full = join(directory, entry);
    const stats = statSync(full);
    if (stats.isDirectory()) {
      yield* walk(full);
    } else if (SOURCE_EXTENSIONS.some((extension) => entry.endsWith(extension))) {
      yield full;
    }
  }
}

function relativePath(file: string): string {
  return relative(ROOT, file).replaceAll("\\", "/");
}

function filesUnder(directory: string, extension: string): string[] {
  return [...walk(join(ROOT, directory))]
    .filter((file) => file.endsWith(extension))
    .map(relativePath)
    .sort();
}

function sourceOf(file: string): string {
  return readFileSync(join(ROOT, file), "utf8");
}

const routeFiles = filesUnder("app", ".tsx")
  .filter((file) => file.endsWith("/page.tsx") || file.endsWith("/layout.tsx"))
  .map((file) => ({ file, source: sourceOf(file) }));

const featureComponentFiles = filesUnder("features/anime/components", ".tsx").map((file) => ({
  file,
  source: sourceOf(file),
}));

describe("App Router architecture guardrails", () => {
  test("pages and layouts never import server queries", () => {
    const violations: string[] = [];
    for (const { file, source } of routeFiles) {
      for (const match of source.matchAll(/from\s+["']([^"']+)["']/g)) {
        const modulePath = match[1] ?? "";
        if (
          modulePath.includes("anime-queries") ||
          modulePath.includes("/queries/") ||
          modulePath.endsWith("/queries")
        ) {
          violations.push(`${file}: imports ${modulePath}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  test("pages stay synchronous unless they explicitly opt out with instant = false", () => {
    const violations = routeFiles
      .filter(
        ({ source }) =>
          /export\s+default\s+async\s+function/.test(source) &&
          !source.includes("export const instant = false"),
      )
      .map(({ file }) => `${file}: async default page without explicit instant = false`);
    expect(violations).toEqual([]);
  });

  test("pages do not forward raw params/searchParams promises into features", () => {
    const violations: string[] = [];
    for (const { file, source } of routeFiles) {
      if (/\b(?:params|searchParams)\s*=\s*\{/.test(source)) {
        violations.push(`${file}: passes a raw route prop as a feature prop`);
      }
    }
    expect(violations).toEqual([]);
  });

  test("feature components do not accept route-shaped params/searchParams props", () => {
    const violations: string[] = [];
    for (const { file, source } of featureComponentFiles) {
      if (/\b(?:params|searchParams)\s*:/.test(source)) {
        violations.push(`${file}: feature component prop named params/searchParams`);
      }
    }
    expect(violations).toEqual([]);
  });

  test("feature components do not pre-wrap page data in Suspense", () => {
    // BrowsePaginator owns client-side `use()` boundaries for appended pages;
    // every other page-data boundary belongs in the route file.
    const allowed = new Set(["features/anime/components/browse/browse-paginator.tsx"]);
    const violations = featureComponentFiles
      .filter(
        ({ file, source }) =>
          !allowed.has(file) && (/<Suspense\b/.test(source) || /<RevealSuspense\b/.test(source)),
      )
      .map(({ file }) => `${file}: feature-owned Suspense boundary`);
    expect(violations).toEqual([]);
  });

  test("query modules stay server-only", () => {
    const queryFiles = [
      "features/anime/anime-queries.ts",
      ...filesUnder("features/anime/queries", ".ts"),
    ];
    const missing = queryFiles.filter(
      (file) => !/^\s*import\s+["']server-only["'];/.test(sourceOf(file)),
    );
    expect(missing).toEqual([]);
  });
});
