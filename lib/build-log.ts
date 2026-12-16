// Signatures of disallowed dynamic access, failed compilation, and generic
// build errors. None of these are expected on a clean build of this app.
export const BUILD_LOG_SIGNATURES = [
  {
    label: "client URL hook outside Suspense",
    pattern: /CLIENT_HOOK_DYNAMIC|blocking-prerender-client-hook/,
  },
  { label: "Next.js error digest", pattern: /digest:\s*'/ },
  { label: "build error", pattern: /^\s*Error:/m },
  { label: "failed compilation", pattern: /Failed to compile/ },
] as const;

const ANILIST_ERROR_HEADER = /Error \[AniListError\]:/;
const DIGEST_LINE = /^\s*digest:\s*'/;
const TRANSIENT_ANILIST_KIND = /kind:\s*'(?:network|outage|rate_limited|busy|circuit_open)'/;
const TRANSIENT_ANILIST_MESSAGE =
  /Error \[AniListError\]: (?:AniList request timed out|AniList request failed|AniList rate limit hit|AniList is temporarily unavailable|AniList request queue is full|AniList returned an empty response|AniList server error \()/;

/**
 * Blank out Next's serialized error blocks for expected AniList failures.
 *
 * `next build` still fetches cached AniList data while prerendering shells. An
 * upstream timeout is printed with a digest and exits 0 even though the page
 * catches it and renders a source-error panel. Only transient failure kinds are
 * ignored; a GraphQL error (usually a broken query) still fails the gate.
 * Lines stay in place so reported line numbers still match the original log.
 */
export function stripExpectedAnilistFailures(log: string): string {
  const lines = log.split(/\r?\n/);
  const ignored = new Array<boolean>(lines.length).fill(false);

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (line === undefined || ignored[index] || !ANILIST_ERROR_HEADER.test(line)) continue;

    let digestIndex = -1;
    for (let cursor = index + 1; cursor < lines.length; cursor += 1) {
      const candidate = lines[cursor];
      if (candidate === undefined) break;
      if (ANILIST_ERROR_HEADER.test(candidate)) break;
      if (DIGEST_LINE.test(candidate)) {
        digestIndex = cursor;
        break;
      }
    }
    if (digestIndex === -1) continue;

    const block = lines.slice(index, digestIndex + 1).join("\n");
    if (/kind:\s*'graphql'/.test(block)) continue;
    if (!TRANSIENT_ANILIST_KIND.test(block) && !TRANSIENT_ANILIST_MESSAGE.test(block)) {
      continue;
    }

    for (let cursor = index; cursor <= digestIndex; cursor += 1) ignored[cursor] = true;
  }

  return lines.map((line, index) => (ignored[index] ? "" : line)).join("\n");
}

export function findBuildLogProblems(log: string): string[] {
  const checkedLog = stripExpectedAnilistFailures(log);
  return BUILD_LOG_SIGNATURES.filter(({ pattern }) => pattern.test(checkedLog)).map(
    ({ label }) => label,
  );
}
