import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

/**
 * Local client-bundle budget check against the production build output.
 *
 * Run `bun run build` first, then `bun run check:size`. Baselines measured on
 * Next 16.5: root main chunks ~133.5 KB gzip, CSS ~19.9 KB gzip, all emitted
 * JS+CSS chunks ~402 KB gzip. Budgets leave modest headroom while catching
 * accidental heavy imports in the shell or stylesheet.
 */
const ROOT = process.cwd();
const MANIFEST = join(ROOT, ".next", "build-manifest.json");
const CHUNKS_DIR = join(ROOT, ".next", "static", "chunks");

const BUDGETS = {
  rootMainBytes: 140 * 1024,
  cssBytes: 24 * 1024,
  totalBytes: 450 * 1024,
} as const;

if (!existsSync(MANIFEST) || !existsSync(CHUNKS_DIR)) {
  console.error("No production build found. Run `bun run build` first.");
  process.exit(1);
}

function gzipBytes(...paths: string[]): number {
  let total = 0;
  for (const path of paths) {
    try {
      total += gzipSync(readFileSync(path)).length;
    } catch {
      // A manifest entry that is not emitted locally was already validated by
      // the build itself; ignore it here rather than failing on a missing file.
    }
  }
  return total;
}

const manifest = JSON.parse(readFileSync(MANIFEST, "utf8")) as {
  rootMainFiles?: string[];
};
const rootFiles = (manifest.rootMainFiles ?? []).map((file) => join(ROOT, ".next", file));
const rootMainBytes = gzipBytes(...rootFiles);

const chunkFiles = readdirSync(CHUNKS_DIR, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.(?:js|css)$/.test(entry.name))
  .map((entry) => join(entry.parentPath, entry.name));
const cssFiles = chunkFiles.filter((file) => file.endsWith(".css"));
const jsFiles = chunkFiles.filter((file) => file.endsWith(".js"));
const cssBytes = gzipBytes(...cssFiles);
const totalBytes = gzipBytes(...chunkFiles);

const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB gzip`;
const failures: string[] = [];
if (rootMainBytes > BUDGETS.rootMainBytes) {
  failures.push(`root main chunks ${kb(rootMainBytes)} > ${kb(BUDGETS.rootMainBytes)}`);
}
if (cssBytes > BUDGETS.cssBytes) {
  failures.push(`CSS ${kb(cssBytes)} > ${kb(BUDGETS.cssBytes)}`);
}
if (totalBytes > BUDGETS.totalBytes) {
  failures.push(`all chunks ${kb(totalBytes)} > ${kb(BUDGETS.totalBytes)}`);
}

console.log(
  `Bundle size: root main ${kb(rootMainBytes)} (${rootFiles.length} files), CSS ${kb(cssBytes)}, all ${kb(totalBytes)} (${jsFiles.length + cssFiles.length} chunks).`,
);
if (failures.length > 0) {
  console.error(`\nSize budget exceeded:\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log("Size budget OK.");
