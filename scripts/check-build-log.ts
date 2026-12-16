import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { BUILD_LOG_SIGNATURES, stripExpectedAnilistFailures } from "../lib/build-log";

/**
 * `next build` can exit 0 while printing prerender-validation errors to stderr
 * (Cache Components fallback shells are allowed to fail validation). CI must
 * not treat those as a green build, so this gate reads the captured output.
 * Expected transient AniList failures are ignored; see lib/build-log.ts.
 *
 * Usage: bun scripts/check-build-log.ts <path-to-build.log>
 */
const path = resolve(process.argv[2] ?? "build.log");

if (!existsSync(path)) {
  console.error(`Build log missing: ${path}`);
  process.exit(1);
}

const log = stripExpectedAnilistFailures(readFileSync(path, "utf8"));

const findings: string[] = [];
for (const { label, pattern } of BUILD_LOG_SIGNATURES) {
  if (pattern.test(log)) findings.push(label);
}

if (findings.length > 0) {
  console.error(`Build log contains ${findings.join(", ")}:\n`);
  const lines = log.split(/\r?\n/);
  for (const [index, line] of lines.entries()) {
    if (BUILD_LOG_SIGNATURES.some(({ pattern }) => pattern.test(line))) {
      console.error(`  ${index + 1}: ${line.trim()}`);
    }
  }
  console.error(`\nSee ${path} for the full output.`);
  process.exit(1);
}

console.log("Build log clean: no prerender or compilation errors.");
