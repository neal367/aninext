import "server-only";
import { AniListError } from "./anilist-errors";
import { rejectAllQueued, clearPumpTimer, pumpQueue, queueDepth } from "./anilist-queue";
import { applyEffectiveLimit, MAX_LIMIT, MIN_LIMIT } from "./anilist-quota";
import {
  circuitOpenError,
  DEFAULT_LIMIT,
  getAniListState,
  OPEN_DURATION_MS,
  trackOriginEvent,
  type FailureReason,
} from "./anilist-runtime";
import { logMetric } from "./metrics";

// Circuit breaker
const FAILURE_WINDOW_MS = 30_000;
const FAILURE_THRESHOLD = 12;
const MAX_OPEN_DURATION_MS = 60_000;
const RECOVERY_INTERVAL_MS = 120_000;

export function checkCircuitBreaker(): boolean {
  const state = getAniListState();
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

export function onSuccess() {
  const state = getAniListState();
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

export function onRateLimitHit(retryAfterSeconds: number | undefined, operation: string) {
  const state = getAniListState();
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

export function onUltimateFailure(operation: string, reason: FailureReason) {
  const state = getAniListState();
  const timedOut = reason === "timeout";
  trackOriginEvent(timedOut ? "timeout" : "failure", operation);
  // GraphQL errors and other 4xx responses prove the origin is reachable;
  // they are caller/query problems, not availability failures, so only the
  // latter may trip the circuit breaker.
  const countsTowardCircuit = reason !== "graphql" && reason !== "client";
  const now = Date.now();
  if (countsTowardCircuit) {
    state.failureTimestamps.push(now);
    while (
      state.failureTimestamps.length > 0 &&
      now - (state.failureTimestamps[0] ?? now) > FAILURE_WINDOW_MS
    ) {
      state.failureTimestamps.shift();
    }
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

  if (
    countsTowardCircuit &&
    (state.failureTimestamps.length >= FAILURE_THRESHOLD || state.isHalfOpen)
  ) {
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
    rejectAllQueued(circuitOpenError(now));
  }
}
