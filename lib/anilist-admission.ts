/**
 * Pure admission policy for the AniList scheduler.
 *
 * Decides whether one queued request may start now, must wait, or should be
 * rejected, without touching timers, queues, metrics, or global state. The
 * stateful scheduler in `lib/anilist.ts` owns ordering/timers and applies the
 * returned decision; keeping the policy here makes every gate independently
 * testable and keeps the pipeline easy to evolve.
 */

export type RequestPriority = "high" | "low";

// Hard floor between request starts. The token bucket below paces sustained
// traffic; this keeps a cold burst from issuing starts back-to-back.
export const MIN_START_INTERVAL_MS = 300;

// Local token bucket configuration. Tokens are denominated in quota-cost
// units and refill at effectiveLimit / 60s.
export const WINDOW_MS = 60_000;
export const TOKEN_BURST_CAPACITY = 3;

// AniList documents can consume more than one unit of the rate limit: a
// complex query costs one unit per root field/alias (HomeFeed costs 7,
// SitemapBuckets costs 10). Start each operation from the document's static
// root-selection estimate, then refine it from observed response drops.
export const DEFAULT_OPERATION_COST = 1;
export const MAX_OPERATION_COST = 16;
const COST_LEARNING_FACTOR = 0.5;

// Longest in-line wait for a 429/quota gate; anything longer fails fast (or
// serves stale) instead of hanging a render.
export const MAX_RATE_LIMIT_WAIT_MS = 10_000;

// Keep the tail of the reported quota for user-facing page reads. Speculative
// work (palette type-ahead, sitemap regeneration) is rejected before dispatch
// when spending another cost would dip into that reserve.
export const LOW_PRIORITY_RESERVE_RATIO = 0.2;
export const LOW_PRIORITY_TOKEN_RESERVE = 1;

export interface AdmissionState {
  effectiveLimit: number;
  serverLimit: number | null;
  /**
   * Token balance. It can go negative after an operation costs more than the
   * burst bucket holds; the debt is repaid by refill before the next admit.
   */
  tokens: number;
  tokensUpdatedAt: number;
  lastRequestStartMs: number;
  quotaRemaining: number | null;
  quotaResetAtMs: number;
}

export interface AdmissionCandidate {
  operation: string;
  priority: RequestPriority;
  cost: number;
}

export type AdmissionRejection =
  | { kind: "busy"; message: string }
  | { kind: "rate_limited"; message: string; retryAfterSeconds: number; status: 429 };

export type AdmissionDecision =
  | {
      action: "admit";
      tokens: number;
      tokensUpdatedAt: number;
      quotaRemaining: number | null;
    }
  | {
      action: "wait";
      waitMs: number;
      quotaDeferred: boolean;
      tokens: number;
      tokensUpdatedAt: number;
    }
  | {
      action: "reject";
      event: "priorityBlocked" | "quotaBlocked";
      error: AdmissionRejection;
    };

export function tokenCapacity(effectiveLimit: number): number {
  return Math.max(1, Math.min(TOKEN_BURST_CAPACITY, effectiveLimit));
}

/**
 * Top up the bucket under the current effective limit. Returns the refilled
 * token count and the timestamp the bucket now reflects; a no-op when `now` is
 * not later than the last update.
 */
export function syncTokens(
  tokens: number,
  tokensUpdatedAt: number,
  effectiveLimit: number,
  now: number,
): { tokens: number; tokensUpdatedAt: number } {
  const capacity = tokenCapacity(effectiveLimit);
  if (now > tokensUpdatedAt) {
    const rate = effectiveLimit / WINDOW_MS;
    return {
      tokens: Math.min(capacity, tokens + (now - tokensUpdatedAt) * rate),
      tokensUpdatedAt: now,
    };
  }
  return { tokens: Math.min(capacity, tokens), tokensUpdatedAt };
}

export function reserveForLimit(limit: number): number {
  return Math.max(1, Math.ceil(limit * LOW_PRIORITY_RESERVE_RATIO));
}

/** Clamp and nudge an operation's learned cost toward an observed drop. */
export function nextOperationCost(current: number, observedCost: number): number {
  const next = Math.round(current + (observedCost - current) * COST_LEARNING_FACTOR);
  return Math.min(MAX_OPERATION_COST, Math.max(1, next));
}

function quotaGateRemaining(state: AdmissionState, cost: number, now: number): number {
  if (state.quotaRemaining === null) return 0;
  if (state.quotaResetAtMs <= now) return 0;
  // Tiny server limits still need the full cost even though the bucket cannot
  // hold it; otherwise a heavy operation could slip through with a token.
  if (state.quotaRemaining >= cost) return 0;
  return state.quotaResetAtMs - now;
}

function priorityRejection(): AdmissionDecision {
  return {
    action: "reject",
    event: "priorityBlocked",
    error: { kind: "busy", message: "AniList quota reserve held for page reads" },
  };
}

/**
 * Evaluate one candidate against the admission gates.
 *
 * Gate order matters: hard quota holds/rejections are reported before local
 * pacing, and every independent wait requirement is combined with `max` so the
 * scheduler wakes only once all of them have cleared.
 */
export function evaluateAdmission(
  state: AdmissionState,
  candidate: AdmissionCandidate,
  now: number,
): AdmissionDecision {
  const { tokens, tokensUpdatedAt } = syncTokens(
    state.tokens,
    state.tokensUpdatedAt,
    state.effectiveLimit,
    now,
  );
  const cost = Math.max(1, candidate.cost);
  const waitReasons: number[] = [];
  let quotaDeferred = false;

  const quotaWait = quotaGateRemaining(state, cost, now);
  if (quotaWait > 0) {
    if (quotaWait > MAX_RATE_LIMIT_WAIT_MS) {
      return {
        action: "reject",
        event: "quotaBlocked",
        error: {
          kind: "rate_limited",
          message: "AniList rate limit hit",
          retryAfterSeconds: Math.ceil(quotaWait / 1000),
          status: 429,
        },
      };
    }
    waitReasons.push(quotaWait);
    quotaDeferred = true;
  }

  if (candidate.priority === "low") {
    if (
      quotaWait === 0 &&
      state.quotaRemaining !== null &&
      state.quotaResetAtMs > now &&
      state.quotaRemaining - cost < reserveForLimit(state.serverLimit ?? state.effectiveLimit)
    ) {
      return priorityRejection();
    }

    const capacity = tokenCapacity(state.effectiveLimit);
    if (capacity <= LOW_PRIORITY_TOKEN_RESERVE) {
      // The bucket is too small to hold even the reserve alongside any work.
      return priorityRejection();
    }
  }

  const sinceLastStart =
    state.lastRequestStartMs > 0 ? now - state.lastRequestStartMs : MIN_START_INTERVAL_MS;
  if (sinceLastStart < MIN_START_INTERVAL_MS) {
    waitReasons.push(MIN_START_INTERVAL_MS - sinceLastStart);
  }

  const capacity = tokenCapacity(state.effectiveLimit);
  const reserve = candidate.priority === "low" ? LOW_PRIORITY_TOKEN_RESERVE : 0;
  // Wait until the whole cost plus any local reserve is available. If the cost
  // exceeds the bucket, wait for a full bucket; the remainder is carried as a
  // negative balance and repaid by refill instead of rejecting heavy work or
  // silently undercounting its quota use.
  const requiredTokens = Math.min(capacity, cost + reserve);
  if (tokens < requiredTokens) {
    const rate = state.effectiveLimit / WINDOW_MS;
    waitReasons.push(Math.max(1, Math.ceil((requiredTokens - tokens) / rate) + 5));
  }

  if (waitReasons.length > 0) {
    return {
      action: "wait",
      waitMs: Math.max(...waitReasons),
      quotaDeferred,
      tokens,
      tokensUpdatedAt,
    };
  }

  const quotaRemaining =
    state.quotaResetAtMs > now && state.quotaRemaining !== null && state.quotaRemaining >= cost
      ? state.quotaRemaining - cost
      : state.quotaRemaining;

  return {
    action: "admit",
    tokens: tokens - cost,
    tokensUpdatedAt: now,
    quotaRemaining,
  };
}
