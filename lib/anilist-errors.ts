export type AniListErrorKind = "rate_limited" | "outage" | "graphql" | "network" | "circuit_open";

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
