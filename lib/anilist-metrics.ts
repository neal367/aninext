/**
 * Pure counters/window helpers for AniList origin observability.
 *
 * These live apart from `lib/anilist.ts` so the aggregation rules (per-operation
 * latency, retry/429/failure totals) can be unit tested without the stateful
 * client or fake timers. Vercel Runtime Cache handles `"use cache: remote"`
 * hit/miss accounting; this window covers every request that actually reaches
 * AniList, including local dedup and stale-fallback hits.
 */
export type OriginEvent =
  | "request"
  | "retry"
  | "retry429"
  | "dedupHit"
  | "staleHit"
  | "circuitOpen"
  | "rateLimited"
  | "quotaBlocked"
  | "quotaDeferred"
  | "priorityBlocked"
  | "queueFull"
  | "failure"
  | "timeout";

export interface OriginOperationStats {
  requests: number;
  dedupHits: number;
  staleHits: number;
  retries: number;
  retries429: number;
  quotaBlocked: number;
  quotaDeferred: number;
  priorityBlocked: number;
  failures: number;
  timeouts: number;
  latencySamples: number;
  latencyMs: number;
  maxLatencyMs: number;
}

export interface OriginStats {
  requests: number;
  retries: number;
  retries429: number;
  dedupHits: number;
  staleHits: number;
  rateLimited: number;
  quotaBlocked: number;
  quotaDeferred: number;
  priorityBlocked: number;
  queueFull: number;
  failures: number;
  timeouts: number;
  circuitOpens: number;
  latencySamples: number;
  latencyMs: number;
  maxLatencyMs: number;
  operations: Record<string, OriginOperationStats>;
}

function emptyOperationStats(): OriginOperationStats {
  return {
    requests: 0,
    dedupHits: 0,
    staleHits: 0,
    retries: 0,
    retries429: 0,
    quotaBlocked: 0,
    quotaDeferred: 0,
    priorityBlocked: 0,
    failures: 0,
    timeouts: 0,
    latencySamples: 0,
    latencyMs: 0,
    maxLatencyMs: 0,
  };
}

export function emptyOriginStats(): OriginStats {
  return {
    requests: 0,
    retries: 0,
    retries429: 0,
    dedupHits: 0,
    staleHits: 0,
    rateLimited: 0,
    quotaBlocked: 0,
    quotaDeferred: 0,
    priorityBlocked: 0,
    queueFull: 0,
    failures: 0,
    timeouts: 0,
    circuitOpens: 0,
    latencySamples: 0,
    latencyMs: 0,
    maxLatencyMs: 0,
    operations: {},
  };
}

function operationStats(stats: OriginStats, operation: string): OriginOperationStats {
  return (stats.operations[operation] ??= emptyOperationStats());
}

export function recordOriginEvent(stats: OriginStats, event: OriginEvent, operation: string) {
  switch (event) {
    case "request":
      stats.requests += 1;
      operationStats(stats, operation).requests += 1;
      break;
    case "retry":
      stats.retries += 1;
      operationStats(stats, operation).retries += 1;
      break;
    case "retry429":
      stats.retries429 += 1;
      operationStats(stats, operation).retries429 += 1;
      break;
    case "dedupHit":
      stats.dedupHits += 1;
      operationStats(stats, operation).dedupHits += 1;
      break;
    case "staleHit":
      stats.staleHits += 1;
      operationStats(stats, operation).staleHits += 1;
      break;
    case "circuitOpen":
      stats.circuitOpens += 1;
      break;
    case "rateLimited":
      stats.rateLimited += 1;
      break;
    case "quotaBlocked":
      stats.quotaBlocked += 1;
      operationStats(stats, operation).quotaBlocked += 1;
      break;
    case "quotaDeferred":
      stats.quotaDeferred += 1;
      operationStats(stats, operation).quotaDeferred += 1;
      break;
    case "priorityBlocked":
      stats.priorityBlocked += 1;
      operationStats(stats, operation).priorityBlocked += 1;
      break;
    case "queueFull":
      stats.queueFull += 1;
      break;
    case "failure":
      stats.failures += 1;
      operationStats(stats, operation).failures += 1;
      break;
    case "timeout":
      stats.timeouts += 1;
      operationStats(stats, operation).timeouts += 1;
      break;
  }
}

export function recordOriginLatency(stats: OriginStats, operation: string, durationMs: number) {
  const duration = Math.max(0, Math.round(durationMs));
  stats.latencySamples += 1;
  stats.latencyMs += duration;
  if (duration > stats.maxLatencyMs) stats.maxLatencyMs = duration;

  const op = operationStats(stats, operation);
  op.latencySamples += 1;
  op.latencyMs += duration;
  if (duration > op.maxLatencyMs) op.maxLatencyMs = duration;
}

export function hasOriginActivity(stats: OriginStats): boolean {
  return (
    stats.requests > 0 ||
    stats.dedupHits > 0 ||
    stats.staleHits > 0 ||
    stats.rateLimited > 0 ||
    stats.quotaBlocked > 0 ||
    stats.quotaDeferred > 0 ||
    stats.priorityBlocked > 0 ||
    stats.queueFull > 0 ||
    stats.failures > 0 ||
    stats.timeouts > 0 ||
    stats.circuitOpens > 0
  );
}

function averageLatency(latencyMs: number, samples: number): number {
  return samples > 0 ? Math.round(latencyMs / samples) : 0;
}

export function summarizeOriginStats(stats: OriginStats) {
  return {
    requests: stats.requests,
    retries: stats.retries,
    retries429: stats.retries429,
    dedupHits: stats.dedupHits,
    staleHits: stats.staleHits,
    rateLimited: stats.rateLimited,
    quotaBlocked: stats.quotaBlocked,
    quotaDeferred: stats.quotaDeferred,
    priorityBlocked: stats.priorityBlocked,
    queueFull: stats.queueFull,
    failures: stats.failures,
    timeouts: stats.timeouts,
    circuitOpens: stats.circuitOpens,
    avgLatencyMs: averageLatency(stats.latencyMs, stats.latencySamples),
    maxLatencyMs: stats.maxLatencyMs,
    operations: Object.fromEntries(
      Object.entries(stats.operations).map(([operation, op]) => [
        operation,
        {
          requests: op.requests,
          dedupHits: op.dedupHits,
          staleHits: op.staleHits,
          retries: op.retries,
          retries429: op.retries429,
          quotaBlocked: op.quotaBlocked,
          quotaDeferred: op.quotaDeferred,
          priorityBlocked: op.priorityBlocked,
          failures: op.failures,
          timeouts: op.timeouts,
          avgLatencyMs: averageLatency(op.latencyMs, op.latencySamples),
          maxLatencyMs: op.maxLatencyMs,
        },
      ]),
    ),
  };
}
