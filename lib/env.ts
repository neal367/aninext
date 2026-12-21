import "./arktype.config";
import { type } from "arktype";

/**
 * Runtime configuration, validated once at module load.
 *
 * Env vars arrive as strings; the schema below is the seam where bad values
 * (a mistyped endpoint, a mailto: site URL) fail fast with ArkType's summary
 * instead of silently breaking every AniList fetch or canonical link.
 * Empty/whitespace values count as unset, matching how hosts template them.
 */
const Env = type({
  "ANILIST_ENDPOINT?": "string.url.http | undefined",
  "NEXT_PUBLIC_SITE_URL?": "string.url.http | undefined",
  "ERROR_REPORT_URL?": "string.url.http | undefined",
  "ERROR_REPORT_TOKEN?": "string > 0 | undefined",
}).pipe((raw) => ({
  anilistEndpoint: trimTrailingSlash(raw.ANILIST_ENDPOINT) ?? "https://graphql.anilist.co",
  siteUrl: trimTrailingSlash(raw.NEXT_PUBLIC_SITE_URL) ?? "https://ani-next.vercel.app",
  errorReportUrl: trimTrailingSlash(raw.ERROR_REPORT_URL),
  errorReportToken: raw.ERROR_REPORT_TOKEN,
}));

export type EnvConfig = typeof Env.infer;

const ENV_KEYS = [
  "ANILIST_ENDPOINT",
  "NEXT_PUBLIC_SITE_URL",
  "ERROR_REPORT_URL",
  "ERROR_REPORT_TOKEN",
] as const;

function trimTrailingSlash(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.replace(/\/+$/, "");
  return trimmed === "" ? undefined : trimmed;
}

export function parseEnv(source: Record<string, string | undefined>): EnvConfig {
  const picked: Record<string, string> = {};
  for (const key of ENV_KEYS) {
    const value = source[key]?.trim();
    if (value) picked[key] = value;
  }

  const parsed = Env(picked);
  if (parsed instanceof type.errors) {
    throw new Error(`Invalid environment configuration:\n${parsed.summary}`);
  }
  return parsed;
}

/**
 * Process-wide configuration, parsed once at first import.
 *
 * Read each known name statically instead of passing `process.env` whole:
 * Next.js cache-key analysis treats dynamic env access in a cached module's
 * import graph as all-env-dependent and falls back to the build ID, which
 * would drop every remote cache entry on each deploy.
 */
export const env: EnvConfig = parseEnv({
  ANILIST_ENDPOINT: process.env["ANILIST_ENDPOINT"],
  NEXT_PUBLIC_SITE_URL: process.env["NEXT_PUBLIC_SITE_URL"],
  ERROR_REPORT_URL: process.env["ERROR_REPORT_URL"],
  ERROR_REPORT_TOKEN: process.env["ERROR_REPORT_TOKEN"],
});
