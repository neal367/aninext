import "server-only";
import { TOKEN_BURST_CAPACITY, type RequestPriority } from "./anilist-admission";
import { AniListError } from "./anilist-errors";
import {
  emptyOriginStats,
  hasOriginActivity,
  recordOriginEvent,
  recordOriginLatency,
  summarizeOriginStats,
  type OriginEvent,
  type OriginStats,
} from "./anilist-metrics";
import { logMetric } from "./metrics";

export interface QueueEntry {
  priority: RequestPriority;
  operation: string;
  resolve: () => void;
  reject: (error: AniListError) => void;
  timer: ReturnType<typeof setTimeout> | undefined;
  quotaDeferred?: boolean | undefined;
}

export type FailureReason =
  | "timeout"
  | "network"
  | "outage"
  | "graphql"
  | "rate_limited"
  | "client";

export interface AniListRuntimeState {
  activeRequestCount: number;
  /** Separate FIFO queues preserve strict priority without scanning/mixing. */
  highQueue: QueueEntry[];
  lowQueue: QueueEntry[];
  pumpTimer: ReturnType<typeof setTimeout> | null;
  pumpDueAtMs: number;
  lastRequestStartMs: number;
  rateLimitedUntilMs: number;
  effectiveLimit: number;
  lastLimitAdjustMs: number;
  /** Local token bucket refilled at effectiveLimit per minute. */
  tokens: number;
  tokensUpdatedAt: number;
  /** Most recent server-advertised per-minute limit, if headers provided it. */
  serverLimit: number | null;
  /** Server-reported quota for the current reset window, when headers provide it. */
  quotaResetAtMs: number;
  quotaRemaining: number | null;
  /** Last raw `X-RateLimit-Remaining` seen in the current reset window, for cost learning. */
  lastObservedRemaining: number | null;
  /** Learned/estimated quota units consumed by each GraphQL operation. */
  operationCosts: Map<string, number>;
  /** Static root-selection cost floor that learned observations cannot dip below. */
  operationCostFloors: Map<string, number>;
  failureTimestamps: number[];
  circuitOpenUntil: number;
  isHalfOpen: boolean;
  halfOpenProbeInFlight: boolean;
  currentOpenDurationMs: number;
  inFlightMap: Map<string, Promise<unknown>>;
  staleResponses: Map<string, { data: unknown; storedAt: number }>;
  originStats: OriginStats;
  windowStats: OriginStats;
  originSummaryStartedAt: number;
  originSummaryLastAt: number;
}

// Default origin budget: degraded upstream is 30 req/min (least value observed
// from live headers); the admission policy learns/adjusts from headers.
export const DEFAULT_LIMIT = 30;
export const OPEN_DURATION_MS = 12_000;

// Emit at most one summary per 30s (or immediately once 50 origin requests
// accumulate), so low-traffic instances still report and bursts stay bounded.
const ORIGIN_METRICS_WINDOW = 50;
const ORIGIN_SUMMARY_INTERVAL_MS = 30_000;

export function operationName(query: string): string {
  const match = /(?:query|mutation)\s+([A-Za-z_][A-Za-z0-9_]*)/.exec(query);
  return match?.[1] ?? "anonymous";
}

const globalForAniList = globalThis as typeof globalThis & {
  __aniNextAniListState?: AniListRuntimeState;
};

/**
 * The process-wide scheduler state, read lazily from globalThis.
 *
 * Reading lazily (instead of capturing a module-level constant) is what lets
 * cache-busted test imports reset the state by deleting the global, and keeps
 * every server bundle copy in one process sharing the same origin budget.
 */
export function getAniListState(): AniListRuntimeState {
  return (globalForAniList.__aniNextAniListState ??= {
    activeRequestCount: 0,
    highQueue: [],
    lowQueue: [],
    pumpTimer: null,
    pumpDueAtMs: 0,
    lastRequestStartMs: 0,
    rateLimitedUntilMs: 0,
    effectiveLimit: DEFAULT_LIMIT,
    lastLimitAdjustMs: 0,
    tokens: TOKEN_BURST_CAPACITY,
    tokensUpdatedAt: Date.now(),
    serverLimit: null,
    quotaResetAtMs: 0,
    quotaRemaining: null,
    lastObservedRemaining: null,
    operationCosts: new Map(),
    operationCostFloors: new Map(),
    failureTimestamps: [],
    circuitOpenUntil: 0,
    isHalfOpen: false,
    halfOpenProbeInFlight: false,
    currentOpenDurationMs: OPEN_DURATION_MS,
    inFlightMap: new Map(),
    staleResponses: new Map(),
    originStats: emptyOriginStats(),
    windowStats: emptyOriginStats(),
    originSummaryStartedAt: Date.now(),
    originSummaryLastAt: 0,
  });
}

export function trackOriginEvent(event: OriginEvent, operation: string) {
  const state = getAniListState();
  recordOriginEvent(state.originStats, event, operation);
  recordOriginEvent(state.windowStats, event, operation);
}

export function noteLatency(operation: string, durationMs: number) {
  const state = getAniListState();
  recordOriginLatency(state.originStats, operation, durationMs);
  recordOriginLatency(state.windowStats, operation, durationMs);
}

export function maybeEmitOriginSummary() {
  const state = getAniListState();
  if (!hasOriginActivity(state.windowStats)) return;
  const now = Date.now();
  if (
    state.windowStats.requests < ORIGIN_METRICS_WINDOW &&
    now - state.originSummaryLastAt < ORIGIN_SUMMARY_INTERVAL_MS
  ) {
    return;
  }

  logMetric("anilist.origin.summary", {
    ...summarizeOriginStats(state.windowStats),
    windowSeconds: Math.max(1, Math.round((now - state.originSummaryStartedAt) / 1000)),
    localLimit: state.effectiveLimit,
    serverLimit: state.serverLimit ?? DEFAULT_LIMIT,
  });
  state.windowStats = emptyOriginStats();
  state.originSummaryStartedAt = now;
  state.originSummaryLastAt = now;
}

export function wait(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export function jitter(ms: number) {
  return Math.round(ms * (0.6 + Math.random() * 0.8));
}

export function rateLimitInteger(headers: Headers, name: string): number | null {
  const raw = headers.get(name);
  if (raw === null) return null;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isSafeInteger(value) ? value : null;
}

export function circuitOpenError(now = Date.now()): AniListError {
  const state = getAniListState();
  return new AniListError(
    "AniList is temporarily unavailable",
    "circuit_open",
    Math.ceil((state.circuitOpenUntil - now) / 1000),
  );
}
