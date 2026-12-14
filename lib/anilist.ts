import "server-only";
import { AniListError } from "./anilist-errors";

const ENDPOINT = process.env["ANILIST_ENDPOINT"] ?? "https://graphql.anilist.co";
const USER_AGENT = "AniNext/0.1 (+https://ani-next.vercel.app)";
// Per-attempt network cap. Short enough that a stalled socket can be retried
// inside the total budget instead of consuming it whole (a 15s cap left ~5s —
// not enough for a second full attempt, so one stall failed the render).
const REQUEST_TIMEOUT_MS = 8_000;
// Budget for work actually spent on AniList: network attempts plus their
// backoffs. Time queued behind the concurrency cap or held by a 429 gate is
// excluded, so a cold render no longer reports a timeout for a request that
// never got a chance to run.
const TOTAL_BUDGET_MS = 20_000;
// Hard cap on waiting for a concurrency slot, so a saturated queue fails loudly
// instead of hanging the render.
const MAX_QUEUE_WAIT_MS = 10_000;
// A 429 gate longer than this is surfaced as rate_limited instead of being
// slept through.
const MAX_RATE_LIMIT_WAIT_MS = 10_000;

const MAX_CONCURRENT = 3;

// Degraded upstream: 30 req/min. Live header check on 2026-12-14 still reported
// `X-RateLimit-Limit: 30`, so keep the conservative budget. Pace request starts
// so bursts can't burn the whole window at once, and gate all starts behind a
// shared 429 backoff.
const MIN_START_INTERVAL_MS = 300;

// Sliding window rate limiter (adaptive limit starting at 30, floor 10, ceiling 30)
const WINDOW_MS = 60_000;
const MIN_LIMIT = 10;
const MAX_LIMIT = 30;
const RECOVERY_INTERVAL_MS = 120_000;

// Circuit breaker
const FAILURE_WINDOW_MS = 30_000;
const FAILURE_THRESHOLD = 12;
const OPEN_DURATION_MS = 12_000;
const MAX_OPEN_DURATION_MS = 60_000;
const MAX_WORTH_RETRYING_MS = 8_000;

interface AniListRuntimeState {
  activeRequestCount: number;
  requestQueue: (() => void)[];
  lastRequestStartMs: number;
  rateLimitedUntilMs: number;
  requestLog: number[];
  effectiveLimit: number;
  lastLimitAdjustMs: number;
  failureTimestamps: number[];
  circuitOpenUntil: number;
  isHalfOpen: boolean;
  currentOpenDurationMs: number;
  inFlightMap: Map<string, Promise<unknown>>;
  originStats: { requests: number; retries429: number; dedupHits: number; circuitOpens: number };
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
  requestQueue: [],
  lastRequestStartMs: 0,
  rateLimitedUntilMs: 0,
  requestLog: [],
  effectiveLimit: 30,
  lastLimitAdjustMs: 0,
  failureTimestamps: [],
  circuitOpenUntil: 0,
  isHalfOpen: false,
  currentOpenDurationMs: OPEN_DURATION_MS,
  inFlightMap: new Map<string, Promise<unknown>>(),
  originStats: { requests: 0, retries429: 0, dedupHits: 0, circuitOpens: 0 },
});

function noteOriginEvent(event: "request" | "retry429" | "dedupHit" | "circuitOpen") {
  if (process.env.NODE_ENV === "production") return;
  if (event === "request") state.originStats.requests += 1;
  else if (event === "retry429") state.originStats.retries429 += 1;
  else if (event === "dedupHit") state.originStats.dedupHits += 1;
  else state.originStats.circuitOpens += 1;
  // Logged every 20th request and on every circuit open, so the totals are the
  // true running counts but the line itself is a sample, not every event.
  if (state.originStats.requests % 20 === 0 || event === "circuitOpen") {
    console.debug(
      `[AniList] origin pressure (sampled): ${state.originStats.requests} req, ` +
        `${state.originStats.retries429} 429-retries, ${state.originStats.dedupHits} dedup hits, ` +
        `${state.originStats.circuitOpens} circuit opens (limit ${state.effectiveLimit}/min)`,
    );
  }
}

function wait(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms));
}

function jitter(ms: number) {
  return Math.round(ms * (0.6 + Math.random() * 0.8));
}

async function respectLocalBudget(): Promise<void> {
  const now = Date.now();
  if (now < state.rateLimitedUntilMs) {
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
    return;
  }
  const sinceLastStart = now - state.lastRequestStartMs;
  if (state.lastRequestStartMs > 0 && sinceLastStart < MIN_START_INTERVAL_MS) {
    await wait(MIN_START_INTERVAL_MS - sinceLastStart);
    return respectLocalBudget();
  }
  while (state.requestLog.length > 0 && now - (state.requestLog[0] ?? 0) > WINDOW_MS) {
    state.requestLog.shift();
  }
  if (state.requestLog.length >= state.effectiveLimit) {
    const oldest = state.requestLog[0] ?? now;
    const rawWait = WINDOW_MS - (now - oldest) + Math.floor(Math.random() * 50) + 10;
    const waitMs = Math.min(rawWait, 1500);
    await wait(waitMs);
    return respectLocalBudget();
  }
  const stamped = Date.now();
  state.requestLog.push(stamped);
  state.lastRequestStartMs = stamped;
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
  state.currentOpenDurationMs = OPEN_DURATION_MS;

  const now = Date.now();
  if (now - state.lastLimitAdjustMs > RECOVERY_INTERVAL_MS && state.effectiveLimit < MAX_LIMIT) {
    state.effectiveLimit = Math.min(MAX_LIMIT, state.effectiveLimit + 5);
    state.lastLimitAdjustMs = now;
  }
}

function onRateLimitHit(retryAfterSeconds?: number) {
  state.effectiveLimit = Math.max(MIN_LIMIT, Math.floor(state.effectiveLimit * 0.7));
  state.lastLimitAdjustMs = Date.now();
  // Shared gate: one 429 pauses every queued request, not just the unlucky one.
  const retryAfterMs =
    typeof retryAfterSeconds === "number" && Number.isFinite(retryAfterSeconds)
      ? retryAfterSeconds * 1000
      : 5000;
  const gateMs = Math.min(Math.max(retryAfterMs, 1000), 30_000);
  state.rateLimitedUntilMs = Math.max(state.rateLimitedUntilMs, Date.now() + gateMs);
  // Always logged, not just in dev: a 429 burst is exactly the production signal
  // that the origin budget is being overspent, and Vercel captures console.warn.
  console.warn(
    `[AniList] rate limited: pausing ${Math.round(gateMs / 1000)}s, local limit now ${state.effectiveLimit}/min`,
  );
}

function onUltimateFailure() {
  const now = Date.now();
  state.failureTimestamps.push(now);
  while (
    state.failureTimestamps.length > 0 &&
    now - (state.failureTimestamps[0] ?? now) > FAILURE_WINDOW_MS
  ) {
    state.failureTimestamps.shift();
  }

  if (state.failureTimestamps.length >= FAILURE_THRESHOLD || state.isHalfOpen) {
    state.circuitOpenUntil = now + state.currentOpenDurationMs;
    noteOriginEvent("circuitOpen");
    console.error(
      `[AniList] circuit opened for ${Math.round(state.currentOpenDurationMs / 1000)}s after repeated failures`,
    );
    state.failureTimestamps.length = 0;
    state.isHalfOpen = false;
    state.currentOpenDurationMs = Math.min(MAX_OPEN_DURATION_MS, state.currentOpenDurationMs * 2);
  }
}

function checkCircuitBreaker() {
  const now = Date.now();
  if (state.circuitOpenUntil > now) {
    const remainingSec = Math.ceil((state.circuitOpenUntil - now) / 1000);
    throw new AniListError("AniList is temporarily unavailable", "circuit_open", remainingSec);
  }
  if (state.circuitOpenUntil > 0) {
    state.circuitOpenUntil = 0;
    state.isHalfOpen = true;
  }
}

async function track<T>(run: () => Promise<T>): Promise<T> {
  let acquired = false;
  if (state.activeRequestCount >= MAX_CONCURRENT) {
    await new Promise<void>((resolve, reject) => {
      const wake = () => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        const index = state.requestQueue.indexOf(wake);
        if (index !== -1) state.requestQueue.splice(index, 1);
        reject(new AniListError("AniList request queue is full", "network"));
      }, MAX_QUEUE_WAIT_MS);
      state.requestQueue.push(wake);
    });
    // A wake() hands its slot over; a timeout never did.
    acquired = true;
  } else {
    state.activeRequestCount += 1;
    acquired = true;
  }

  try {
    return await run();
  } finally {
    // Only a caller that holds a slot may release one. Releasing on a queue
    // timeout dropped state.activeRequestCount below the real in-flight count, so the
    // next request skipped the queue while MAX_CONCURRENT were still running.
    if (acquired) {
      const next = state.requestQueue.shift();
      if (next) next();
      else state.activeRequestCount -= 1;
    }
  }
}

export async function anilistFetch<T>(
  query: string,
  variables: Record<string, unknown>,
  retries = 2,
): Promise<T> {
  const key = `${query}:${JSON.stringify(variables)}`;

  // Dedup first, gate second. The circuit breaker is about spending budget on
  // *new* origin work: a request that already left the wire may still succeed
  // while the breaker is open, and joining its promise costs nothing. Checking
  // the breaker first meant a joiner was turned away with `circuit_open` while
  // the identical call was in flight and about to return data.
  const existing = state.inFlightMap.get(key);
  if (existing) {
    noteOriginEvent("dedupHit");
    return existing as Promise<T>;
  }

  checkCircuitBreaker();

  const promise = (async (): Promise<T> => {
    // Only the network attempts and their backoffs count against the budget —
    // queueing and 429 gates are bounded separately above.
    let spentMs = 0;

    const attempt = async (remaining: number): Promise<T> => {
      await respectLocalBudget();

      let res: Response | null = null;
      let fetchError: unknown = null;
      const attemptTimeoutMs = Math.max(1_000, TOTAL_BUDGET_MS - spentMs);

      try {
        noteOriginEvent("request");
        res = await track(() => {
          const dispatchedAt = Date.now();
          return fetch(ENDPOINT, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
              "User-Agent": USER_AGENT,
            },
            body: JSON.stringify({ query, variables }),
            signal: AbortSignal.timeout(Math.min(REQUEST_TIMEOUT_MS, attemptTimeoutMs)),
          }).finally(() => {
            spentMs += Date.now() - dispatchedAt;
          });
        });
      } catch (error) {
        fetchError = error;
      }

      if (fetchError != null || !res) {
        const timedOut = isTimeoutError(fetchError);
        // A stalled socket usually clears on a fresh connection, so timeouts
        // retry quickly — but only when a whole new attempt still fits in the
        // budget. Otherwise the remainder is too short to succeed and the
        // request fails fast instead of hanging the render twice over.
        const retryFits = !timedOut || spentMs + REQUEST_TIMEOUT_MS <= TOTAL_BUDGET_MS;
        if (remaining > 0 && spentMs < TOTAL_BUDGET_MS && retryFits) {
          const attemptIndex = retries - remaining;
          const backoff = timedOut
            ? jitter(250)
            : jitter(Math.min(3000, Math.round(300 * Math.pow(2, attemptIndex))));
          await wait(backoff);
          spentMs += backoff;
          return attempt(remaining - 1);
        }
        onUltimateFailure();
        throw toNetworkError(fetchError);
      }

      if (res.status === 429) {
        const retryAfter = retryAfterSeconds(res.headers, 5);
        onRateLimitHit(retryAfter);
        const retryAfterMs = retryAfter * 1000;

        if (retryAfterMs <= MAX_WORTH_RETRYING_MS && remaining > 0 && spentMs < TOTAL_BUDGET_MS) {
          noteOriginEvent("retry429");
          const backoff = jitter(retryAfterMs);
          await wait(backoff);
          spentMs += backoff;
          return attempt(remaining - 1);
        }
        onUltimateFailure();
        throw new AniListError("AniList rate limit hit", "rate_limited", retryAfter, 429);
      }

      if (res.status === 403) {
        onUltimateFailure();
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
          const attemptIndex = retries - remaining;
          const backoff = jitter(Math.min(3000, Math.round(300 * Math.pow(2, attemptIndex))));
          await wait(backoff);
          spentMs += backoff;
          return attempt(remaining - 1);
        }
        onUltimateFailure();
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
        onUltimateFailure();
        throw new AniListError(
          `AniList request failed (${res.status})`,
          "network",
          undefined,
          res.status,
        );
      }

      let json: { errors?: { message: string }[]; data?: T | null };
      try {
        json = (await res.json()) as { errors?: { message: string }[]; data?: T | null };
      } catch (error) {
        if (remaining > 0 && spentMs < TOTAL_BUDGET_MS) {
          const attemptIndex = retries - remaining;
          const backoff = jitter(Math.min(3000, Math.round(300 * Math.pow(2, attemptIndex))));
          await wait(backoff);
          spentMs += backoff;
          return attempt(remaining - 1);
        }
        onUltimateFailure();
        throw toNetworkError(error, res.status);
      }

      if (json.data != null) {
        onSuccess();
        return json.data;
      }

      if (json.errors?.length) {
        onUltimateFailure();
        throw new AniListError(
          json.errors[0]?.message ?? "AniList returned a GraphQL error",
          "graphql",
          undefined,
          res.status,
        );
      }

      onUltimateFailure();
      throw new AniListError("AniList returned an empty response", "outage", undefined, res.status);
    };

    // The wall-clock race is gone: it fired while requests were still queued.
    // Each attempt is bounded by what is left of the network budget instead.
    return attempt(retries);
  })().finally(() => {
    state.inFlightMap.delete(key);
  });

  state.inFlightMap.set(key, promise);
  return promise;
}
