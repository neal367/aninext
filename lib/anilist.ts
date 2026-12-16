import "server-only";
import {
  DEFAULT_OPERATION_COST,
  MAX_OPERATION_COST,
  MAX_RATE_LIMIT_WAIT_MS,
  TOKEN_BURST_CAPACITY,
  WINDOW_MS,
  evaluateAdmission,
  nextOperationCost,
  syncTokens,
  tokenCapacity,
  type AdmissionCandidate,
  type RequestPriority,
} from "./anilist-admission";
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
import { readSharedLastGood, rememberSharedLastGood } from "./anilist-shared-cache";
import { env } from "./env";
import { logMetric } from "./metrics";

const ENDPOINT = env.anilistEndpoint;
const USER_AGENT = "AniNext/0.1 (+https://ani-next.vercel.app)";
// Per-attempt network cap. Short enough that a stalled socket can be retried
// inside the total budget instead of consuming it whole (a 15s cap left ~5s —
// not enough for a second full attempt, so one stall failed the render).
const REQUEST_TIMEOUT_MS = 7_000;
// Budget for work actually spent on AniList: network attempts plus their
// backoffs. Time queued behind the concurrency cap or held by a 429 gate is
// excluded, so a cold render no longer reports a timeout for a request that
// never got a chance to run. Two 7s attempts fit here; a third would not.
const TOTAL_BUDGET_MS = 15_000;
// Hard cap on waiting for a concurrency slot, so a saturated queue fails loudly
// instead of hanging the render. Kept below the attempt budget so queued readers
// receive a circuit/stale answer before their function timeout.
const MAX_QUEUE_WAIT_MS = 8_000;

// Last successful payload per query/variables. This is a process-local safety
// net, not a freshness contract: it is read only when a later origin attempt
// fails transiently, and only for a day. Next's remote cache remains the
// primary cache; the Runtime Cache mirror in anilist-shared-cache.ts gives a
// cold instance or new deploy the same fallback when Vercel provides it.
const STALE_RESPONSE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const STALE_RESPONSE_LIMIT = 64;

const MAX_CONCURRENT = 3;

// Degraded upstream: 30 req/min. Live header check on 2026-12-14 still reported
// `X-RateLimit-Limit: 30`, so keep the conservative budget. The admission
// policy in `lib/anilist-admission.ts` owns pacing, token-bucket refill, quota
// reserve and learned cost policy; this module owns queues, timers and state.
const DEFAULT_LIMIT = 30;
const MIN_LIMIT = 10;
const MAX_LIMIT = 120;
const RECOVERY_INTERVAL_MS = 120_000;

// Circuit breaker
const FAILURE_WINDOW_MS = 30_000;
const FAILURE_THRESHOLD = 12;
const OPEN_DURATION_MS = 12_000;
const MAX_OPEN_DURATION_MS = 60_000;
const MAX_WORTH_RETRYING_MS = 8_000;

interface QueueEntry {
  priority: RequestPriority;
  operation: string;
  resolve: () => void;
  reject: (error: AniListError) => void;
  timer: ReturnType<typeof setTimeout> | undefined;
  quotaDeferred?: boolean | undefined;
}

// Emit at most one summary per 30s (or immediately once 50 origin requests
// accumulate), so low-traffic instances still report and bursts stay bounded.
const ORIGIN_METRICS_WINDOW = 50;
const ORIGIN_SUMMARY_INTERVAL_MS = 30_000;

type FailureReason = "timeout" | "network" | "outage" | "graphql" | "rate_limited";

function operationName(query: string): string {
  const match = /(?:query|mutation)\s+([A-Za-z_][A-Za-z0-9_]*)/.exec(query);
  return match?.[1] ?? "anonymous";
}

interface AniListRuntimeState {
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

// `globalThis` so every server bundle/module copy in this process shares one
// budget. This is still a per-process brake, not a cross-instance quota; the
// shared `"use cache: remote"` entries are what keep origin traffic bounded
// across serverless instances.
const globalForAniList = globalThis as typeof globalThis & {
  __aniNextAniListState?: AniListRuntimeState;
};
const state = (globalForAniList.__aniNextAniListState ??= {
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
  failureTimestamps: [],
  circuitOpenUntil: 0,
  isHalfOpen: false,
  halfOpenProbeInFlight: false,
  currentOpenDurationMs: OPEN_DURATION_MS,
  inFlightMap: new Map<string, Promise<unknown>>(),
  staleResponses: new Map(),
  originStats: emptyOriginStats(),
  windowStats: emptyOriginStats(),
  originSummaryStartedAt: Date.now(),
  originSummaryLastAt: 0,
});

function trackOriginEvent(event: OriginEvent, operation: string) {
  recordOriginEvent(state.originStats, event, operation);
  recordOriginEvent(state.windowStats, event, operation);
}

function noteLatency(operation: string, durationMs: number) {
  recordOriginLatency(state.originStats, operation, durationMs);
  recordOriginLatency(state.windowStats, operation, durationMs);
}

function maybeEmitOriginSummary() {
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

function wait(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms));
}

function jitter(ms: number) {
  return Math.round(ms * (0.6 + Math.random() * 0.8));
}

function rateLimitInteger(headers: Headers, name: string): number | null {
  const raw = headers.get(name);
  if (raw === null) return null;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isSafeInteger(value) ? value : null;
}

function applyEffectiveLimit(limit: number) {
  const now = Date.now();
  const previousCapacity = tokenCapacity(state.effectiveLimit);
  const synced = syncTokens(state.tokens, state.tokensUpdatedAt, state.effectiveLimit, now);
  state.effectiveLimit = Math.min(MAX_LIMIT, Math.max(1, limit));
  const nextCapacity = tokenCapacity(state.effectiveLimit);
  // A lower server limit must shrink the burst allowance too: tokens earned
  // under a larger ceiling must not let a burst exceed the new ceiling.
  const shrink = Math.max(0, previousCapacity - nextCapacity);
  state.tokens = Math.max(0, Math.min(nextCapacity, synced.tokens - shrink));
  state.tokensUpdatedAt = now;
}

function noteServerLimit(reportedLimit: number | null) {
  if (reportedLimit === null || reportedLimit <= 0) return;
  const limit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(reportedLimit)));
  if (state.serverLimit === limit) return;
  state.serverLimit = limit;
  if (state.effectiveLimit > limit) {
    applyEffectiveLimit(limit);
  } else if (state.lastLimitAdjustMs === 0 && state.effectiveLimit !== limit) {
    // No 429 has forced a conservative limit yet: adopt the origin's ceiling.
    applyEffectiveLimit(limit);
  }
}

function operationCost(operation: string): number {
  return state.operationCosts.get(operation) ?? DEFAULT_OPERATION_COST;
}

/** Nudge an operation's cost toward the drop AniList reported for it. */
function learnOperationCost(operation: string, observedCost: number) {
  const current = operationCost(operation);
  const next = nextOperationCost(current, observedCost);
  if (next !== current) state.operationCosts.set(operation, next);
}

/**
 * Track AniList's reported quota so we slow down *before* the next request is
 * rejected with 429. `X-RateLimit-Remaining` is authoritative across instances;
 * for the same reset window keep the lowest observed value (in-flight responses
 * can arrive out of order); admission policy reserves the cost locally.
 */
function noteQuotaHeaders(headers: Headers, operation: string) {
  noteServerLimit(rateLimitInteger(headers, "X-RateLimit-Limit"));
  const remaining = rateLimitInteger(headers, "X-RateLimit-Remaining");
  if (remaining === null) return;
  const resetSeconds = rateLimitInteger(headers, "X-RateLimit-Reset");
  const now = Date.now();
  const reportedReset = resetSeconds !== null ? resetSeconds * 1000 : 0;
  const hasReportedReset = reportedReset > now;
  // Normal 200s carry no reset header (AniList sends it only on 429), so the
  // window end is unknown: hold each observed window for one minute and start
  // a fresh one as soon as the server reports more remaining.
  const previousObserved = state.lastObservedRemaining;
  const windowStale =
    state.quotaResetAtMs <= now || (previousObserved !== null && remaining > previousObserved);
  const resetAtMs = hasReportedReset
    ? reportedReset
    : windowStale
      ? now + WINDOW_MS
      : state.quotaResetAtMs;

  if (resetAtMs !== state.quotaResetAtMs || windowStale) {
    state.quotaResetAtMs = resetAtMs;
    state.quotaRemaining = remaining;
    state.lastObservedRemaining = remaining;
    return;
  }

  // Same reset window: the drop since the previous response is our best
  // estimate of what this operation consumed. Sequential reads learn exact
  // costs; concurrent responses can smear a batch drop across operations, so
  // the observation is clamped and smoothed instead of trusted raw.
  if (previousObserved !== null && remaining < previousObserved) {
    const observedCost = previousObserved - remaining;
    if (observedCost >= 1 && observedCost <= MAX_OPERATION_COST) {
      learnOperationCost(operation, observedCost);
    }
  }
  state.lastObservedRemaining =
    previousObserved === null ? remaining : Math.min(previousObserved, remaining);
  state.quotaRemaining =
    state.quotaRemaining === null ? remaining : Math.min(state.quotaRemaining, remaining);
}

async function waitForRateLimitGate(): Promise<void> {
  for (;;) {
    const now = Date.now();
    if (now >= state.rateLimitedUntilMs) return;
    const gateRemaining = state.rateLimitedUntilMs - now;
    if (gateRemaining > MAX_RATE_LIMIT_WAIT_MS) {
      throw new AniListError(
        "AniList rate limit hit",
        "rate_limited",
        Math.ceil(gateRemaining / 1000),
        429,
      );
    }
    await wait(gateRemaining);
  }
}

function clearPumpTimer() {
  if (state.pumpTimer) {
    clearTimeout(state.pumpTimer);
    state.pumpTimer = null;
  }
  state.pumpDueAtMs = 0;
}

function schedulePump(delayMs: number) {
  const waitMs = Math.max(1, delayMs);
  const dueAt = Date.now() + waitMs;
  if (state.pumpTimer) {
    // An earlier obstacle (e.g. a waiting speculative request) must not hold
    // back a newly admitted high-priority entry that can start sooner.
    if (dueAt >= state.pumpDueAtMs) return;
    clearTimeout(state.pumpTimer);
    state.pumpTimer = null;
  }
  state.pumpDueAtMs = dueAt;
  state.pumpTimer = setTimeout(() => {
    state.pumpTimer = null;
    state.pumpDueAtMs = 0;
    pumpQueue();
  }, waitMs);
}

function queueFor(priority: RequestPriority): QueueEntry[] {
  return priority === "high" ? state.highQueue : state.lowQueue;
}

function queueDepth(): number {
  return state.highQueue.length + state.lowQueue.length;
}

function rejectAllQueued(error: AniListError) {
  for (const queue of [state.highQueue, state.lowQueue]) {
    for (const entry of queue.splice(0)) {
      if (entry.timer) clearTimeout(entry.timer);
      entry.reject(error);
    }
  }
  clearPumpTimer();
}

/**
 * Admit the first eligible candidate from one FIFO priority queue.
 *
 * A waiting head does not block a later eligible request in the same priority
 * class (for example, a heavy learned-cost query waiting for tokens must not
 * stall a light query beside it), while rejection removes the candidate and
 * records its metric. If nothing can start, returns the earliest wake delay.
 */
function tryAdmitFromQueue(queue: QueueEntry[], now: number): "admitted" | "empty" | number {
  let earliestWait = Number.POSITIVE_INFINITY;

  for (let index = 0; index < queue.length;) {
    const entry = queue[index];
    if (!entry) break;

    const candidate: AdmissionCandidate = {
      operation: entry.operation,
      priority: entry.priority,
      cost: operationCost(entry.operation),
    };
    const decision = evaluateAdmission(state, candidate, now);

    if (decision.action === "reject") {
      queue.splice(index, 1);
      if (entry.timer) clearTimeout(entry.timer);
      trackOriginEvent(decision.event, entry.operation);
      entry.reject(
        decision.error.kind === "busy"
          ? new AniListError(decision.error.message, "busy")
          : new AniListError(
              decision.error.message,
              "rate_limited",
              decision.error.retryAfterSeconds,
              decision.error.status,
            ),
      );
      continue;
    }

    if (decision.action === "wait") {
      state.tokens = decision.tokens;
      state.tokensUpdatedAt = decision.tokensUpdatedAt;
      if (decision.quotaDeferred && !entry.quotaDeferred) {
        entry.quotaDeferred = true;
        trackOriginEvent("quotaDeferred", entry.operation);
      }
      earliestWait = Math.min(earliestWait, decision.waitMs);
      index += 1;
      continue;
    }

    queue.splice(index, 1);
    if (entry.timer) clearTimeout(entry.timer);
    state.tokens = decision.tokens;
    state.tokensUpdatedAt = decision.tokensUpdatedAt;
    state.quotaRemaining = decision.quotaRemaining;
    state.activeRequestCount += 1;
    state.lastRequestStartMs = now;
    entry.resolve();
    return "admitted";
  }

  if (queue.length > 0) return earliestWait;
  return "empty";
}

/**
 * Strict priority: high-priority work is considered first; low priority only
 * starts in the same tick if the high queue drained to empty. Once a queue has
 * waiting entries, the scheduler waits rather than letting speculative work
 * jump ahead and consume its tokens or quota.
 */
function tryAdmitNext(now: number): "admitted" | "empty" | number {
  for (const queue of [state.highQueue, state.lowQueue]) {
    if (queue.length === 0) continue;
    const result = tryAdmitFromQueue(queue, now);
    if (result === "admitted") return "admitted";
    if (typeof result === "number") return result;
  }
  return "empty";
}

/** Drain queues while concurrency slots are free; schedule a wake-up on wait. */
function pumpQueue() {
  if (queueDepth() === 0) {
    clearPumpTimer();
    return;
  }

  const circuitNow = Date.now();
  if (state.circuitOpenUntil > circuitNow) {
    // A request already in a queue passed the entry check before the breaker
    // opened; it must not spend a slot during the pause either.
    rejectAllQueued(circuitOpenError(circuitNow));
    return;
  }

  while (state.activeRequestCount < MAX_CONCURRENT && queueDepth() > 0) {
    const now = Date.now();

    if (now < state.rateLimitedUntilMs) {
      const remaining = state.rateLimitedUntilMs - now;
      if (remaining > MAX_RATE_LIMIT_WAIT_MS) {
        rejectAllQueued(
          new AniListError(
            "AniList rate limit hit",
            "rate_limited",
            Math.ceil(remaining / 1000),
            429,
          ),
        );
        return;
      }
      schedulePump(remaining);
      return;
    }

    const outcome = tryAdmitNext(now);
    if (outcome === "admitted") continue;
    if (outcome === "empty") {
      clearPumpTimer();
      return;
    }
    schedulePump(outcome);
    return;
  }

  if (queueDepth() === 0) clearPumpTimer();
}

function acquirePermit(priority: RequestPriority, operation: string): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const queue = queueFor(priority);
    const entry: QueueEntry = {
      priority,
      operation,
      resolve,
      reject,
      timer: undefined,
    };
    entry.timer = setTimeout(() => {
      const index = queue.indexOf(entry);
      if (index !== -1) queue.splice(index, 1);
      if (queueDepth() === 0) clearPumpTimer();
      trackOriginEvent("queueFull", operation);
      reject(new AniListError("AniList request queue is full", "busy"));
    }, MAX_QUEUE_WAIT_MS);
    queue.push(entry);
    // `pumpQueue` resolves synchronously when a permit is available, and
    // schedules a single timer otherwise.
    pumpQueue();
  });
}

function releasePermit() {
  state.activeRequestCount = Math.max(0, state.activeRequestCount - 1);
  pumpQueue();
}

function retryAfterSeconds(headers: Headers, fallback: number) {
  const retryAfterHeader = headers.get("Retry-After");
  const retryAfter = retryAfterHeader === null ? NaN : Number(retryAfterHeader);
  if (Number.isFinite(retryAfter) && retryAfter >= 0) return retryAfter;

  const resetHeader = headers.get("X-RateLimit-Reset");
  const reset = resetHeader === null ? NaN : Number(resetHeader);
  if (Number.isFinite(reset) && reset > 0) {
    return Math.max(0, Math.ceil(reset - Date.now() / 1000));
  }
  return fallback;
}

function isTimeoutError(error: unknown): boolean {
  return error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
}

function toNetworkError(error: unknown, status?: number): AniListError {
  if (error instanceof AniListError) return error;

  const timedOut = isTimeoutError(error);
  return new AniListError(
    timedOut ? "AniList request timed out" : "AniList request failed",
    "network",
    undefined,
    status,
  );
}

function onSuccess() {
  state.failureTimestamps.length = 0;
  state.circuitOpenUntil = 0;
  state.isHalfOpen = false;
  state.halfOpenProbeInFlight = false;
  state.currentOpenDurationMs = OPEN_DURATION_MS;

  const now = Date.now();
  const targetLimit = state.serverLimit ?? DEFAULT_LIMIT;
  if (now - state.lastLimitAdjustMs > RECOVERY_INTERVAL_MS && state.effectiveLimit < targetLimit) {
    applyEffectiveLimit(Math.min(targetLimit, state.effectiveLimit + 5));
    state.lastLimitAdjustMs = now;
  }
}

function onRateLimitHit(retryAfterSeconds: number | undefined, operation: string) {
  const floorLimit = Math.min(MIN_LIMIT, state.serverLimit ?? MIN_LIMIT);
  applyEffectiveLimit(
    Math.max(
      floorLimit,
      Math.min(state.serverLimit ?? MAX_LIMIT, Math.floor(state.effectiveLimit * 0.7)),
    ),
  );
  state.lastLimitAdjustMs = Date.now();
  // Shared gate: one 429 pauses every queued request, not just the unlucky one.
  const retryAfterMs =
    typeof retryAfterSeconds === "number" && Number.isFinite(retryAfterSeconds)
      ? retryAfterSeconds * 1000
      : 5000;
  // Respect the origin's full retry hint: capping at 30s when AniList asks
  // for 38s only earned another 429. Requests wait at most MAX_RATE_LIMIT_WAIT_MS
  // inline; anything longer fails fast (or serves stale) while the gate holds.
  const gateMs = Math.min(Math.max(retryAfterMs, 1000), 120_000);
  state.rateLimitedUntilMs = Math.max(state.rateLimitedUntilMs, Date.now() + gateMs);
  trackOriginEvent("rateLimited", operation);
  // Always logged, not just in dev: a 429 burst is exactly the production signal
  // that the origin budget is being overspent, and Vercel captures console.warn.
  logMetric(
    "anilist.rate_limited",
    {
      operation,
      retryAfterSeconds: retryAfterSeconds ?? 5,
      gateSeconds: Math.round(gateMs / 1000),
      localLimit: state.effectiveLimit,
      serverLimit: state.serverLimit ?? DEFAULT_LIMIT,
      queueDepth: queueDepth(),
    },
    "warn",
  );
  // Wake queued work only after the gate, instead of letting it spin through
  // the pacing check while the shared gate is still active.
  clearPumpTimer();
  pumpQueue();
}

function onUltimateFailure(operation: string, reason: FailureReason) {
  const timedOut = reason === "timeout";
  trackOriginEvent(timedOut ? "timeout" : "failure", operation);
  const now = Date.now();
  state.failureTimestamps.push(now);
  while (
    state.failureTimestamps.length > 0 &&
    now - (state.failureTimestamps[0] ?? now) > FAILURE_WINDOW_MS
  ) {
    state.failureTimestamps.shift();
  }

  // A 429 already emits its own warning in onRateLimitHit; avoid doubling it.
  if (reason !== "rate_limited") {
    logMetric(
      "anilist.request_failed",
      {
        operation,
        reason,
        recentFailures: state.failureTimestamps.length,
        requestsInWindow: state.windowStats.requests,
        failuresInWindow: state.windowStats.failures,
        timeoutsInWindow: state.windowStats.timeouts,
        queueDepth: queueDepth(),
        localLimit: state.effectiveLimit,
      },
      "warn",
    );
  }

  if (state.failureTimestamps.length >= FAILURE_THRESHOLD || state.isHalfOpen) {
    state.circuitOpenUntil = now + state.currentOpenDurationMs;
    trackOriginEvent("circuitOpen", operation);
    logMetric(
      "anilist.circuit_open",
      {
        operation,
        reason,
        openSeconds: Math.round(state.currentOpenDurationMs / 1000),
        failures: state.failureTimestamps.length,
        windowRequests: state.windowStats.requests,
        windowFailures: state.windowStats.failures,
        windowTimeouts: state.windowStats.timeouts,
        queueDepth: queueDepth(),
      },
      "error",
    );
    state.failureTimestamps.length = 0;
    state.isHalfOpen = false;
    state.halfOpenProbeInFlight = false;
    state.currentOpenDurationMs = Math.min(MAX_OPEN_DURATION_MS, state.currentOpenDurationMs * 2);
  }
}

function rememberSuccessfulResponse(key: string, data: unknown) {
  // Re-insert so the map order stays least-recently-SUCCEEDED first.
  state.staleResponses.delete(key);
  state.staleResponses.set(key, { data, storedAt: Date.now() });
  while (state.staleResponses.size > STALE_RESPONSE_LIMIT) {
    const oldest = state.staleResponses.keys().next().value;
    if (oldest === undefined) break;
    state.staleResponses.delete(oldest);
  }
}

function canServeStale(error: unknown): boolean {
  if (!(error instanceof AniListError)) return true;
  // A wrong query or a missing id will fail identically every time; stale data
  // cannot make it correct.
  if (error.kind === "graphql") return false;
  if (error.kind === "network" && error.status === 404) return false;
  return true;
}

function staleResponse(key: string): unknown | undefined {
  const entry = state.staleResponses.get(key);
  if (!entry) return undefined;
  if (Date.now() - entry.storedAt > STALE_RESPONSE_MAX_AGE_MS) {
    state.staleResponses.delete(key);
    return undefined;
  }
  return entry.data;
}

/**
 * Resolve a transient failure from the process map first, then the shared
 * Runtime Cache mirror. A GraphQL error is a code/data bug and never falls
 * back; a missing shared entry leaves the original failure to the caller.
 */
async function recoverStaleResponse(
  key: string,
  error: unknown,
  operation: string,
): Promise<unknown | undefined> {
  if (!canServeStale(error)) return undefined;

  const local = staleResponse(key);
  if (local !== undefined) {
    trackOriginEvent("staleHit", operation);
    return local;
  }

  const shared = await readSharedLastGood(key);
  if (shared === undefined) return undefined;
  trackOriginEvent("staleHit", operation);
  return shared;
}

function circuitOpenError(now = Date.now()): AniListError {
  return new AniListError(
    "AniList is temporarily unavailable",
    "circuit_open",
    Math.ceil((state.circuitOpenUntil - now) / 1000),
  );
}

function checkCircuitBreaker(): boolean {
  const now = Date.now();
  if (state.circuitOpenUntil > now) throw circuitOpenError(now);
  if (state.isHalfOpen) {
    if (state.halfOpenProbeInFlight) {
      throw new AniListError("AniList is recovering", "circuit_open", 1);
    }
    state.halfOpenProbeInFlight = true;
    return true;
  }
  if (state.circuitOpenUntil > 0) {
    state.circuitOpenUntil = 0;
    state.isHalfOpen = true;
    state.halfOpenProbeInFlight = true;
    return true;
  }
  return false;
}

async function track<T>(
  run: () => Promise<T>,
  operation: string,
  priority: RequestPriority = "high",
): Promise<T> {
  await acquirePermit(priority, operation);
  // The permit reserves a start slot; stamp the actual dispatch time here so a
  // microtask/timer delay between grant and fetch cannot shorten the gap the
  // next paced request measures.
  const startedAt = Date.now();
  state.lastRequestStartMs = startedAt;
  try {
    return await run();
  } finally {
    releasePermit();
  }
}

export async function anilistFetch<T>(
  query: string,
  variables: Record<string, unknown>,
  retries = 2,
  priority: RequestPriority = "high",
): Promise<T> {
  const key = `${query}:${JSON.stringify(variables)}`;
  const operation = operationName(query);

  // Dedup first, gate second. The circuit breaker is about spending budget on
  // *new* origin work: a request that already left the wire may still succeed
  // while the breaker is open, and joining its promise costs nothing. Checking
  // the breaker first meant a joiner was turned away with `circuit_open` while
  // the identical call was in flight and about to return data.
  const existing = state.inFlightMap.get(key);
  if (existing) {
    trackOriginEvent("dedupHit", operation);
    return existing as Promise<T>;
  }

  let isProbe = false;
  try {
    isProbe = checkCircuitBreaker();
  } catch (error) {
    const stale = await recoverStaleResponse(key, error, operation);
    if (stale !== undefined) {
      maybeEmitOriginSummary();
      return stale as T;
    }
    throw error;
  }

  const promise = (async (): Promise<T> => {
    // Only the network attempts and their backoffs count against the budget —
    // queueing and 429 gates are bounded separately above.
    let spentMs = 0;

    const attempt = async (remaining: number): Promise<T> => {
      await waitForRateLimitGate();

      let res: Response | null = null;
      let fetchError: unknown = null;
      const attemptTimeoutMs = Math.max(1_000, TOTAL_BUDGET_MS - spentMs);

      try {
        res = await track(
          async () => {
            trackOriginEvent("request", operation);
            const dispatchedAt = Date.now();
            try {
              return await fetch(ENDPOINT, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Accept: "application/json",
                  "User-Agent": USER_AGENT,
                },
                body: JSON.stringify({ query, variables }),
                signal: AbortSignal.timeout(Math.min(REQUEST_TIMEOUT_MS, attemptTimeoutMs)),
              });
            } finally {
              const durationMs = Date.now() - dispatchedAt;
              spentMs += durationMs;
              noteLatency(operation, durationMs);
            }
          },
          operation,
          priority,
        );
      } catch (error) {
        fetchError = error;
      }

      if (fetchError != null || !res) {
        // A queue-full rejection is local backpressure, not an origin failure:
        // retrying it would wait out another full queue window and could trip
        // the upstream circuit breaker for a problem that never reached
        // AniList. Surface it (or stale data) immediately.
        if (fetchError instanceof AniListError) throw fetchError;
        const timedOut = isTimeoutError(fetchError);
        // A stalled socket usually clears on a fresh connection, so timeouts
        // retry quickly — but only when a whole new attempt still fits in the
        // budget. Otherwise the remainder is too short to succeed and the
        // request fails fast instead of hanging the render twice over.
        const retryFits = !timedOut || spentMs + REQUEST_TIMEOUT_MS <= TOTAL_BUDGET_MS;
        if (remaining > 0 && spentMs < TOTAL_BUDGET_MS && retryFits) {
          trackOriginEvent("retry", operation);
          const attemptIndex = retries - remaining;
          const backoff = timedOut
            ? jitter(250)
            : jitter(Math.min(3000, Math.round(300 * Math.pow(2, attemptIndex))));
          await wait(backoff);
          spentMs += backoff;
          return attempt(remaining - 1);
        }
        onUltimateFailure(operation, timedOut ? "timeout" : "network");
        throw toNetworkError(fetchError);
      }

      noteQuotaHeaders(res.headers, operation);

      if (res.status === 429) {
        const retryAfter = retryAfterSeconds(res.headers, 5);
        onRateLimitHit(retryAfter, operation);
        const retryAfterMs = retryAfter * 1000;

        if (retryAfterMs <= MAX_WORTH_RETRYING_MS && remaining > 0 && spentMs < TOTAL_BUDGET_MS) {
          trackOriginEvent("retry429", operation);
          const backoff = jitter(retryAfterMs);
          await wait(backoff);
          spentMs += backoff;
          return attempt(remaining - 1);
        }
        onUltimateFailure(operation, "rate_limited");
        throw new AniListError("AniList rate limit hit", "rate_limited", retryAfter, 429);
      }

      if (res.status === 403) {
        onUltimateFailure(operation, "outage");
        let msg = "AniList API temporarily unavailable";
        try {
          const json = (await res.json()) as { errors?: { message: string }[] };
          if (json?.errors?.[0]?.message) {
            msg = json.errors[0].message;
          }
        } catch {
          // ignore parse error
        }
        throw new AniListError(msg, "outage", undefined, 403);
      }

      if (res.status >= 500 && res.status < 600) {
        if (remaining > 0 && spentMs < TOTAL_BUDGET_MS) {
          trackOriginEvent("retry", operation);
          const attemptIndex = retries - remaining;
          const backoff = jitter(Math.min(3000, Math.round(300 * Math.pow(2, attemptIndex))));
          await wait(backoff);
          spentMs += backoff;
          return attempt(remaining - 1);
        }
        onUltimateFailure(operation, "outage");
        let msg = `AniList server error (${res.status})`;
        try {
          const json = (await res.json()) as { errors?: { message: string }[] };
          if (json?.errors?.[0]?.message) {
            msg = json.errors[0].message;
          }
        } catch {
          // ignore parse error
        }
        throw new AniListError(msg, "outage", undefined, res.status);
      }

      if (!res.ok) {
        onUltimateFailure(operation, "network");
        throw new AniListError(
          `AniList request failed (${res.status})`,
          "network",
          undefined,
          res.status,
        );
      }

      let json: { errors?: { message: string }[]; data?: T | null };
      const parseStartedAt = Date.now();
      try {
        json = (await res.json()) as { errors?: { message: string }[]; data?: T | null };
      } catch (error) {
        spentMs += Date.now() - parseStartedAt;
        if (remaining > 0 && spentMs < TOTAL_BUDGET_MS) {
          trackOriginEvent("retry", operation);
          const attemptIndex = retries - remaining;
          const backoff = jitter(Math.min(3000, Math.round(300 * Math.pow(2, attemptIndex))));
          await wait(backoff);
          spentMs += backoff;
          return attempt(remaining - 1);
        }
        const timedOut = isTimeoutError(error);
        onUltimateFailure(operation, timedOut ? "timeout" : "network");
        throw toNetworkError(error, res.status);
      }
      spentMs += Date.now() - parseStartedAt;

      if (json.data != null) {
        onSuccess();
        rememberSuccessfulResponse(key, json.data);
        await rememberSharedLastGood(key, json.data);
        return json.data;
      }

      if (json.errors?.length) {
        onUltimateFailure(operation, "graphql");
        throw new AniListError(
          json.errors[0]?.message ?? "AniList returned a GraphQL error",
          "graphql",
          undefined,
          res.status,
        );
      }

      onUltimateFailure(operation, "outage");
      throw new AniListError("AniList returned an empty response", "outage", undefined, res.status);
    };

    // The wall-clock race is gone: it fired while requests were still queued.
    // Each attempt is bounded by what is left of the network budget instead.
    return attempt(retries).catch(async (error: unknown) => {
      const stale = await recoverStaleResponse(key, error, operation);
      if (stale === undefined) throw error;
      return stale as T;
    });
  })().finally(() => {
    // A local rejection (queue full, aborted wait) never reaches onSuccess or
    // onUltimateFailure; release the single half-open probe slot so the next
    // caller can retry instead of locking the breaker half-open forever.
    if (isProbe && state.halfOpenProbeInFlight) state.halfOpenProbeInFlight = false;
    state.inFlightMap.delete(key);
    maybeEmitOriginSummary();
  });

  state.inFlightMap.set(key, promise);
  return promise;
}
