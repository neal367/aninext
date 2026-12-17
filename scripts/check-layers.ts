import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { checkFileImports } from "../lib/layer-check";

/**
 * Enforces the dependency direction the codebase is organised around.
 *
 *   app/        may import anything
 *   features/   may import features/, components/, lib/
 *   components/ may import components/, lib/          <-- never features/
 *   lib/        may import lib/ only                  <-- the leaf layer
 *
 * The rule that actually bit: a shared primitive imported a *feature* helper,
 * which quietly made every component depend on the anime domain. Keeping lib/
 * and components/ free of feature imports is what lets them stay reusable and
 * what keeps this check honest instead of aspirational.
 *
 * Run with `bun scripts/check-layers.ts`. Exits non-zero on a violation so CI
 * fails rather than reporting.
 */

const ROOT = process.cwd();
const SOURCE_EXTENSIONS = [".ts", ".tsx", ".mts", ".cts"];
const SKIP_DIRECTORIES = new Set(["node_modules", ".next", ".git", "dist", "build", "coverage"]);

function* walk(directory: string): Generator<string> {
  for (const entry of readdirSync(directory)) {
    if (SKIP_DIRECTORIES.has(entry)) continue;
    const full = join(directory, entry);
    const stats = statSync(full);
    if (stats.isDirectory()) {
      yield* walk(full);
    } else if (SOURCE_EXTENSIONS.some((extension) => entry.endsWith(extension))) {
      yield full;
    }
  }
}

const violations: string[] = [];

for (const file of walk(ROOT)) {
  const relativePath = relative(ROOT, file).replaceAll("\\", "/");
  const source = readFileSync(file, "utf8");
  violations.push(...checkFileImports(relativePath, source));
}

if (violations.length > 0) {
  console.error("Layer violations:\n");
  for (const violation of violations) console.error(`  ${violation}`);
  console.error(`\n${violations.length} violation(s).`);
  process.exit(1);
}

console.log("Layers OK: app -> features -> components -> lib.");
