import "server-only";
import {
  MAX_RATE_LIMIT_WAIT_MS,
  evaluateAdmission,
  type AdmissionCandidate,
  type RequestPriority,
} from "./anilist-admission";
import { AniListError } from "./anilist-errors";
import { operationCost } from "./anilist-quota";
import {
  circuitOpenError,
  getAniListState,
  trackOriginEvent,
  type QueueEntry,
} from "./anilist-runtime";

const MAX_CONCURRENT = 3;
// Hard cap on waiting for a concurrency slot, so a saturated queue fails loudly
// instead of hanging the render. Must outlast an allowed inline quota/gate wait
// (otherwise the timer rejects work the scheduler is about to admit) while
// staying below the 15s attempt budget.
const MAX_QUEUE_WAIT_MS = MAX_RATE_LIMIT_WAIT_MS + 2_000;

export function clearPumpTimer() {
  const state = getAniListState();
  if (state.pumpTimer) {
    clearTimeout(state.pumpTimer);
    state.pumpTimer = null;
  }
  state.pumpDueAtMs = 0;
}

export function schedulePump(delayMs: number) {
  const state = getAniListState();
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
  const state = getAniListState();
  return priority === "high" ? state.highQueue : state.lowQueue;
}

export function queueDepth(): number {
  const state = getAniListState();
  return state.highQueue.length + state.lowQueue.length;
}

export function rejectAllQueued(error: AniListError) {
  const state = getAniListState();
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
  const state = getAniListState();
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
  const state = getAniListState();
  for (const queue of [state.highQueue, state.lowQueue]) {
    if (queue.length === 0) continue;
    const result = tryAdmitFromQueue(queue, now);
    if (result === "admitted") return "admitted";
    if (typeof result === "number") return result;
  }
  return "empty";
}

/** Drain queues while concurrency slots are free; schedule a wake-up on wait. */
export function pumpQueue() {
  const state = getAniListState();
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

export function acquirePermit(priority: RequestPriority, operation: string): Promise<void> {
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

export function releasePermit() {
  const state = getAniListState();
  state.activeRequestCount = Math.max(0, state.activeRequestCount - 1);
  pumpQueue();
}
