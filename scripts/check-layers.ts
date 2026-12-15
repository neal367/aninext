import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix, relative } from "node:path";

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

type Layer = "app" | "features" | "components" | "lib" | "other";

interface Rule {
  allowed: Layer[];
  description: string;
}

const RULES: Record<Exclude<Layer, "other">, Rule> = {
  app: {
    allowed: ["app", "features", "components", "lib"],
    description: "routes compose features, components and lib",
  },
  features: {
    allowed: ["features", "components", "lib"],
    description: "a feature owns its domain and may use shared code",
  },
  components: {
    allowed: ["components", "lib"],
    description: "shared UI must not depend on a feature",
  },
  lib: {
    allowed: ["lib"],
    description: "the leaf layer depends on nothing but itself",
  },
};

const SOURCE_EXTENSIONS = [".ts", ".tsx", ".mts", ".cts"];
const SKIP_DIRECTORIES = new Set(["node_modules", ".next", ".git", "dist", "build", "coverage"]);

function layerOf(relativePath: string): Layer {
  const [head] = relativePath.split(/[\\/]/);
  if (head === "app" || head === "features" || head === "components" || head === "lib") return head;
  return "other";
}

/**
 * Resolve an internal specifier to a repo-relative layer path.
 *
 * Both `@/features/...` aliases and relative imports (`../../lib/...`) count;
 * external packages and paths outside the repo return null. The original
 * checker ignored relative paths, which let `lib/env.ts` import a feature
 * config through `../features/...` without tripping the boundary.
 */
function resolveInternalPath(specifier: string, fromFile: string): string | null {
  if (specifier.startsWith("@/")) return specifier.slice(2);
  if (!specifier.startsWith(".")) return null;
  const resolved = posix.normalize(posix.join(posix.dirname(fromFile), specifier));
  return resolved.startsWith("../") ? null : resolved;
}

function importedLayer(specifier: string, fromFile: string): Layer | null {
  const resolved = resolveInternalPath(specifier, fromFile);
  if (!resolved) return null;
  const [head] = resolved.split("/");
  if (head === "app" || head === "features" || head === "components" || head === "lib") return head;
  return "other";
}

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

const IMPORT_PATTERN = /(?:from\s+|import\s+|require\()\s*["']([^"']+)["']/g;

const violations: string[] = [];

for (const file of walk(ROOT)) {
  const relativePath = relative(ROOT, file).replaceAll("\\", "/");
  const layer = layerOf(relativePath);
  if (layer === "other") continue;

  const rule = RULES[layer];
  const source = readFileSync(file, "utf8");

  for (const match of source.matchAll(IMPORT_PATTERN)) {
    const specifier = match[1];
    if (!specifier) continue;
    const resolved = resolveInternalPath(specifier, relativePath);
    const target = importedLayer(specifier, relativePath);
    if (target !== null && target !== "other" && !rule.allowed.includes(target)) {
      violations.push(
        `${relativePath}: ${layer}/ must not import ${target}/ (${rule.description})`,
      );
    }
    // Pyramid base rule: the data layer (queries/schemas/types) sits below
    // the UI slice and must never import components or routes, even though
    // both live under features/ resp. app-of-origin specifiers.
    const isDataLayer =
      relativePath.startsWith("features/anime/queries/") ||
      relativePath.startsWith("features/anime/lib/schemas/") ||
      relativePath.startsWith("features/anime/types/");
    if (
      isDataLayer &&
      resolved &&
      (resolved.startsWith("components/") || resolved.startsWith("app/"))
    ) {
      violations.push(
        `${relativePath}: data layer must not import UI (${specifier}) (pyramid: lib/schemas/types/queries form the base)`,
      );
    }
  }
}

if (violations.length > 0) {
  console.error("Layer violations:\n");
  for (const violation of violations) console.error(`  ${violation}`);
  console.error(`\n${violations.length} violation(s).`);
  process.exit(1);
}

console.log("Layers OK: app -> features -> components -> lib.");
