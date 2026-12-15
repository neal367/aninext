import { ANILIST_ERROR_KINDS, type AniListErrorKind } from "./anilist-errors";

/**
 * A failure from the data source, in a shape a Server Component can *render*.
 *
 * Next forwards an error thrown in a Server Component to `error.tsx` /
 * `catchError` as a generic message carrying only a `digest` (see the bundled
 * docs, 03-file-conventions/error.md). The `AniListError` class and the `kind`
 * that picks the user-facing copy never reach the client, so a boundary alone
 * can only ever show "something went wrong". The only way to keep rate-limited,
 * outage and network states distinct in production is to turn the failure into
 * a value on the server and stream the panel with it.
 *
 * This module is deliberately free of React and of any presentation, so it can
 * sit under `lib/` and be imported by both the data layer and the UI.
 * `features/anime/lib/safe-read.ts` does the conversion; the panel that renders
 * it lives in `components/ui/source-error.tsx`.
 */
export interface SourceErrorInfo {
  kind: AniListErrorKind;
  message: string;
  retryAfterSeconds?: number | undefined;
}

export const KIND_COPY: Record<AniListErrorKind, { title: string; body: string }> = {
  rate_limited: {
    title: "Rate limited",
    body: "Too many requests. Retrying shortly.",
  },
  outage: {
    title: "Source unavailable",
    body: "AniList is down right now. Try again in a moment.",
  },
  circuit_open: {
    title: "Taking a pause",
    body: "AniList is cooling down after errors. Retrying shortly.",
  },
  graphql: {
    title: "Unexpected response",
    body: "The source returned something we could not read.",
  },
  network: {
    title: "Could not reach the source",
    body: "Check your connection and try again.",
  },
  busy: {
    title: "Source is busy",
    body: "AniList is handling a burst of requests. Try again in a moment.",
  },
};

const KINDS = new Set<string>(ANILIST_ERROR_KINDS);

function isAniListErrorKind(value: unknown): value is AniListErrorKind {
  return typeof value === "string" && KINDS.has(value);
}

/**
 * Structural on purpose. `instanceof AniListError` is not reliable here: the
 * server bundle can carry more than one copy of `lib/anilist-errors` (the route
 * graph, the Server Action chunk, the "use cache" worker), and a class from a
 * second copy fails the check even though the object *is* an AniListError. That
 * silently degraded every panel to the generic fallback.
 */
export function sourceErrorInfo(error: unknown, depth = 0): SourceErrorInfo | null {
  if (depth > 3 || typeof error !== "object" || error === null) return null;
  const candidate = error as {
    name?: unknown;
    kind?: unknown;
    message?: unknown;
    retryAfterSeconds?: unknown;
    cause?: unknown;
  };
  if (candidate.name === "AniListError" && isAniListErrorKind(candidate.kind)) {
    return {
      kind: candidate.kind,
      message: typeof candidate.message === "string" ? candidate.message : "AniList request failed",
      retryAfterSeconds:
        typeof candidate.retryAfterSeconds === "number" &&
        Number.isFinite(candidate.retryAfterSeconds)
          ? candidate.retryAfterSeconds
          : undefined,
    };
  }
  // Next's cache boundary can wrap a failed cached read; keep the original
  // classification instead of degrading the whole panel to the generic fallback.
  return sourceErrorInfo(candidate.cause, depth + 1);
}

/** Whether this failure kind is expected to resolve on its own, by waiting. */
export function isRetryingKind(kind: AniListErrorKind): boolean {
  return kind === "rate_limited" || kind === "circuit_open";
}
