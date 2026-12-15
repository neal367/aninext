/**
 * Single source of truth for AniList failure classes. `source-error.ts`
 * consumes this list at runtime (structural checks) and `KIND_COPY` is an
 * exhaustive record, so adding a kind here forces a matching user-facing copy
 * entry at compile time instead of silently falling through.
 */
export const ANILIST_ERROR_KINDS = [
  "rate_limited",
  "outage",
  "graphql",
  "network",
  "busy",
  "circuit_open",
] as const;

export type AniListErrorKind = (typeof ANILIST_ERROR_KINDS)[number];

export class AniListError extends Error {
  kind: AniListErrorKind;
  retryAfterSeconds?: number | undefined;
  status?: number | undefined;

  constructor(
    message: string,
    kind: AniListErrorKind,
    retryAfterSeconds?: number,
    status?: number,
  ) {
    super(message);
    this.name = "AniListError";
    this.kind = kind;
    this.retryAfterSeconds = retryAfterSeconds;
    this.status = status;
  }
}
