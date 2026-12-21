import "server-only";
import {
  DEFAULT_OPERATION_COST,
  MAX_OPERATION_COST,
  MAX_RATE_LIMIT_WAIT_MS,
  WINDOW_MS,
  nextOperationCost,
  syncTokens,
  tokenCapacity,
} from "./anilist-admission";
import { AniListError } from "./anilist-errors";
import { getAniListState, rateLimitInteger, wait } from "./anilist-runtime";

export const MIN_LIMIT = 10;
export const MAX_LIMIT = 120;

export function applyEffectiveLimit(limit: number) {
  const state = getAniListState();
  const now = Date.now();
  const previousCapacity = tokenCapacity(state.effectiveLimit);
  const synced = syncTokens(state.tokens, state.tokensUpdatedAt, state.effectiveLimit, now);
  state.effectiveLimit = Math.min(MAX_LIMIT, Math.max(1, limit));
  const nextCapacity = tokenCapacity(state.effectiveLimit);
  // A lower server limit must shrink the burst allowance too: keep the number
  // of already-consumed burst tokens consistent with the new, smaller ceiling
  // instead of letting tokens earned under the larger ceiling overspend it.
  // Negative balances are burst debt and are preserved across the change.
  const shrink = Math.max(0, previousCapacity - nextCapacity);
  state.tokens = Math.min(nextCapacity, synced.tokens - shrink);
  state.tokensUpdatedAt = now;
}

export function noteServerLimit(reportedLimit: number | null) {
  const state = getAniListState();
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

export function operationCost(operation: string): number {
  return getAniListState().operationCosts.get(operation) ?? DEFAULT_OPERATION_COST;
}

/**
 * Seed an operation's cost from the static root-selection count compiled with
 * the query. Header observations can refine it upwards, while the estimate
 * stays as a floor so noisy/smeared responses cannot undercount the request.
 */
export function seedOperationCost(operation: string, estimatedCost: number): void {
  const state = getAniListState();
  const rounded = Number.isFinite(estimatedCost)
    ? Math.round(estimatedCost)
    : DEFAULT_OPERATION_COST;
  const safe = Math.min(MAX_OPERATION_COST, Math.max(DEFAULT_OPERATION_COST, rounded));
  const previousFloor = state.operationCostFloors.get(operation) ?? DEFAULT_OPERATION_COST;
  const floor = Math.max(previousFloor, safe);
  state.operationCostFloors.set(operation, floor);
  if (operationCost(operation) < floor) state.operationCosts.set(operation, floor);
}

/** Nudge an operation's cost toward the drop AniList reported for it. */
export function learnOperationCost(operation: string, observedCost: number) {
  const state = getAniListState();
  const current = operationCost(operation);
  const floor = state.operationCostFloors.get(operation) ?? DEFAULT_OPERATION_COST;
  const next = Math.max(floor, nextOperationCost(current, observedCost));
  if (next !== current) state.operationCosts.set(operation, next);
}

/**
 * Track AniList's reported quota so we slow down *before* the next request is
 * rejected with 429. `X-RateLimit-Remaining` is authoritative across instances;
 * for the same reset window keep the lowest observed value (in-flight responses
 * can arrive out of order); admission policy reserves the cost locally.
 */
export function noteQuotaHeaders(headers: Headers, operation: string) {
  const state = getAniListState();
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
  // A reset timestamp matching the window we already track identifies the
  // same window; a higher remaining count there is an out-of-order response,
  // not evidence that the quota reset.
  const sameReportedWindow =
    hasReportedReset && state.quotaResetAtMs > now && reportedReset === state.quotaResetAtMs;
  const windowStale =
    !sameReportedWindow &&
    (state.quotaResetAtMs <= now || (previousObserved !== null && remaining > previousObserved));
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

export async function waitForRateLimitGate(): Promise<void> {
  const state = getAniListState();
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
