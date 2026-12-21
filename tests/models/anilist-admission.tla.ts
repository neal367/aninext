import {
  LOW_PRIORITY_TOKEN_RESERVE,
  MAX_OPERATION_COST,
  TOKEN_BURST_CAPACITY,
  evaluateAdmission,
  reserveForLimit,
  tokenCapacity,
} from "../../lib/anilist-admission.ts";

/**
 * Formal model of the pure AniList admission policy.
 *
 * State mirrors the fields the scheduler stores for one process. Time advances
 * in coarse discrete jumps so the search covers request starts, pacing waits,
 * quota windows, and the low-priority reserve without unbounded timestamps.
 * Outcome state changes are taken from the real `evaluateAdmission` /
 * `tokenCapacity` / `reserveForLimit` functions in lib/anilist-admission.ts.
 */

const EFFECTIVE_LIMIT = 10;
const SERVER_LIMIT = 30;
const RESET_WINDOW_MS = 60_000;

type Time = 0 | 300 | 600 | 55_000 | 60_000 | 120_000;
type Priority = "high" | "low";

let now: Time = 0;
let tokens = 0;
let tokensUpdatedAt = 0;
let lastRequestStart: Time = 0;
let quotaRemaining: number | null = null;
let quotaResetAt: 60_000 | 120_000 = RESET_WINDOW_MS;
let lastAdmitPriority: "none" | Priority = "none";

export const tick = (to: 300 | 600 | 55_000 | 60_000 | 120_000) => {
  if (to <= now) return;
  now = to;
  lastAdmitPriority = "none";
};

export const reportQuota = (
  remaining: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8,
  resetAt: 60_000 | 120_000,
) => {
  if (resetAt <= now) return;
  quotaRemaining = remaining;
  quotaResetAt = resetAt;
  lastAdmitPriority = "none";
};

export const request = (priority: Priority, cost: 1 | 2 | 6) => {
  const decision = evaluateAdmission(
    {
      effectiveLimit: EFFECTIVE_LIMIT,
      serverLimit: SERVER_LIMIT,
      tokens,
      tokensUpdatedAt,
      lastRequestStartMs: lastRequestStart,
      quotaRemaining,
      quotaResetAtMs: quotaResetAt,
    },
    { operation: "model", priority, cost },
    now,
  );

  if (decision.action === "reject") {
    lastAdmitPriority = "none";
    return;
  }

  if (decision.action === "wait") {
    tokens = decision.tokens;
    tokensUpdatedAt = decision.tokensUpdatedAt;
    lastAdmitPriority = "none";
    return;
  }

  tokens = decision.tokens;
  tokensUpdatedAt = decision.tokensUpdatedAt;
  quotaRemaining = decision.quotaRemaining;
  lastRequestStart = now;
  lastAdmitPriority = priority;
};

export const tokensStayWithinCapacity = () =>
  tokens >= -(MAX_OPERATION_COST + TOKEN_BURST_CAPACITY) &&
  tokens <= tokenCapacity(EFFECTIVE_LIMIT);

export const timestampsStayOrdered = () => tokensUpdatedAt <= now && lastRequestStart <= now;

export const quotaNeverGoesNegative = () => quotaRemaining === null || quotaRemaining >= 0;

export const lowPriorityKeepsReserves = () => {
  if (lastAdmitPriority !== "low") return true;
  if (tokens >= 0 && tokens < LOW_PRIORITY_TOKEN_RESERVE) return false;
  if (
    quotaRemaining !== null &&
    quotaResetAt > now &&
    quotaRemaining < reserveForLimit(SERVER_LIMIT)
  ) {
    return false;
  }
  return true;
};
