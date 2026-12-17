/**
 * Pure layer/import rules for `scripts/check-layers.ts`.
 *
 * Kept in `lib/` so the dependency-direction contract can be unit tested
 * without walking the filesystem. The script owns the file walk and reporting.
 *
 *   app/        may import anything
 *   features/   may import features/, components/, lib/
 *   components/ may import components/, lib/          <-- never features/
 *   lib/        may import lib/ only                  <-- the leaf layer
 */

import { posix } from "node:path";

export type Layer = "app" | "features" | "components" | "lib" | "other";

export interface LayerRule {
  allowed: Layer[];
  description: string;
}

export const LAYER_RULES: Record<Exclude<Layer, "other">, LayerRule> = {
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

const INTERNAL_LAYERS = new Set<string>(["app", "features", "components", "lib"]);

export function layerOf(relativePath: string): Layer {
  const [head] = relativePath.split(/[\\/]/);
  if (head === "app" || head === "features" || head === "components" || head === "lib") {
    return head;
  }
  return "other";
}

/**
 * Resolve an internal specifier to a repo-relative layer path.
 *
 * Both `@/features/...` aliases and relative imports (`../../lib/...`) count;
 * external packages and paths outside the repo return null.
 */
export function resolveInternalPath(specifier: string, fromFile: string): string | null {
  if (specifier.startsWith("@/")) return specifier.slice(2);
  if (!specifier.startsWith(".")) return null;
  const resolved = posix.normalize(posix.join(posix.dirname(fromFile), specifier));
  return resolved.startsWith("../") ? null : resolved;
}

export function importedLayer(specifier: string, fromFile: string): Layer | null {
  const resolved = resolveInternalPath(specifier, fromFile);
  if (!resolved) return null;
  const [head] = resolved.split("/");
  if (head && INTERNAL_LAYERS.has(head)) return head as Exclude<Layer, "other">;
  return "other";
}

const IMPORT_PATTERNS: readonly RegExp[] = [
  // Static imports and re-exports: `import x from "…"`, `export { x } from "…"`.
  /\bfrom\s*["']([^"']+)["']/g,
  // Side-effect imports: `import "…"`.
  /\bimport\s*["']([^"']+)["']/g,
  // CommonJS and dynamic imports: `require("…")`, `import(/* chunk */ "…")`.
  /\b(?:require|import)\s*\(\s*(?:\/\*[\s\S]*?\*\/\s*)?["']([^"']+)["']/g,
];

/** All module specifiers referenced by static, side-effect, dynamic or require imports. */
export function extractImportSpecifiers(source: string): string[] {
  const specifiers = new Set<string>();
  for (const pattern of IMPORT_PATTERNS) {
    pattern.lastIndex = 0;
    for (const match of source.matchAll(pattern)) {
      const specifier = match[1];
      if (specifier) specifiers.add(specifier);
    }
  }
  return [...specifiers];
}

/** Violations for one file, phrased like the CLI output. */
export function checkFileImports(relativePath: string, source: string): string[] {
  const layer = layerOf(relativePath);
  if (layer === "other") return [];

  const rule = LAYER_RULES[layer];
  const violations: string[] = [];
  const isDataLayer =
    relativePath.startsWith("features/anime/queries/") ||
    relativePath.startsWith("features/anime/lib/schemas/") ||
    relativePath.startsWith("features/anime/types/");

  for (const specifier of extractImportSpecifiers(source)) {
    const resolved = resolveInternalPath(specifier, relativePath);
    const target = importedLayer(specifier, relativePath);
    if (target !== null && target !== "other" && !rule.allowed.includes(target)) {
      violations.push(
        `${relativePath}: ${layer}/ must not import ${target}/ (${rule.description})`,
      );
    }
    // Pyramid base rule: the data layer (queries/schemas/types) sits below
    // the UI slice and must never import components or routes.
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
  return violations;
}
