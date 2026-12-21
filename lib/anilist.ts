import "server-only";
import {
  checkCircuitBreaker,
  onRateLimitHit,
  onSuccess,
  onUltimateFailure,
} from "./anilist-circuit";
import { AniListError } from "./anilist-errors";
import { acquirePermit, releasePermit } from "./anilist-queue";
import { noteQuotaHeaders, seedOperationCost, waitForRateLimitGate } from "./anilist-quota";
import {
  circuitOpenError,
  getAniListState,
  jitter,
  maybeEmitOriginSummary,
  noteLatency,
  trackOriginEvent,
  wait,
} from "./anilist-runtime";
import { rememberSharedLastGood } from "./anilist-shared-cache";
import { recoverStaleResponse, rememberSuccessfulResponse } from "./anilist-stale";
import { isAniListTracingEnabled, withAniListSpan } from "./anilist-tracing";
import { runInBackground } from "./background";
import { env } from "./env";
import { compileAnilistRequest } from "./graphql-query";

import type { RequestPriority } from "./anilist-admission";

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
// Rejections with a longer retry hint fail fast instead of hanging the render.
const MAX_WORTH_RETRYING_MS = 8_000;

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

async function track<T>(
  run: () => Promise<T>,
  operation: string,
  priority: RequestPriority = "high",
  queryHash?: string,
): Promise<T> {
  const queuedAt = Date.now();
  let queueWaitMs = 0;
  const queryAttributes = queryHash ? { "aninext.query_hash": queryHash } : {};
  if (!isAniListTracingEnabled()) {
    await acquirePermit(priority, operation);
    const startedAt = Date.now();
    const state = getAniListState();
    if (state.circuitOpenUntil > startedAt) {
      releasePermit();
      throw circuitOpenError(startedAt);
    }
    state.lastRequestStartMs = startedAt;
    try {
      return await run();
    } finally {
      releasePermit();
    }
  }

  await withAniListSpan(
    "anilist.queue",
    {
      "aninext.operation": operation,
      "aninext.priority": priority,
      ...queryAttributes,
    },
    async (span) => {
      await acquirePermit(priority, operation);
      queueWaitMs = Date.now() - queuedAt;
      span.setAttribute("aninext.queue_wait_ms", queueWaitMs);
    },
  );
  // The permit reserves a start slot; stamp the actual dispatch time here so a
  // microtask/timer delay between grant and fetch cannot shorten the gap the
  // next paced request measures.
  const startedAt = Date.now();
  const state = getAniListState();
  if (state.circuitOpenUntil > startedAt) {
    releasePermit();
    throw circuitOpenError(startedAt);
  }
  state.lastRequestStartMs = startedAt;
  try {
    return await withAniListSpan(
      "anilist.attempt",
      {
        "aninext.operation": operation,
        "aninext.priority": priority,
        "aninext.queue_wait_ms": queueWaitMs,
        ...queryAttributes,
      },
      () => run(),
    );
  } finally {
    releasePermit();
  }
}

async function recoverStale(
  key: string,
  error: unknown,
  operation: string,
  queryHash?: string,
): Promise<unknown | undefined> {
  if (!isAniListTracingEnabled()) return recoverStaleResponse(key, error, operation);
  return withAniListSpan(
    "anilist.stale_fallback",
    { "aninext.operation": operation, ...(queryHash ? { "aninext.query_hash": queryHash } : {}) },
    async (span) => {
      const stale = await recoverStaleResponse(key, error, operation);
      if (stale !== undefined) span.setAttribute("aninext.stale_hit", true);
      return stale;
    },
  );
}

export async function anilistFetch<T>(
  query: string,
  variables: Record<string, unknown>,
  retries = 2,
  priority: RequestPriority = "high",
): Promise<T> {
  const state = getAniListState();
  const compiled = compileAnilistRequest(query, variables);
  const { key, operation, queryHash, variablesJson, estimatedCost } = compiled;
  const queryText = compiled.query;
  seedOperationCost(operation, estimatedCost);
  // Build the wire JSON from the same canonical pieces used for the request
  // key so equivalent calls send byte-identical bodies and retries reuse the
  // serialized payload instead of stringifying variables again.
  const requestBody = `{"query":${JSON.stringify(queryText)},"variables":${variablesJson}}`;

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
    const stale = await recoverStale(key, error, operation, queryHash);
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
      const attemptTimeoutMs = Math.max(1, Math.min(REQUEST_TIMEOUT_MS, TOTAL_BUDGET_MS - spentMs));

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
                body: requestBody,
                signal: AbortSignal.timeout(attemptTimeoutMs),
              });
            } finally {
              const durationMs = Date.now() - dispatchedAt;
              spentMs += durationMs;
              noteLatency(operation, durationMs);
            }
          },
          operation,
          priority,
          queryHash,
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
        const attemptIndex = retries - remaining;
        const backoff = timedOut
          ? jitter(250)
          : jitter(Math.min(3000, Math.round(300 * Math.pow(2, attemptIndex))));
        if (remaining > 0 && retryFits && spentMs + backoff < TOTAL_BUDGET_MS) {
          trackOriginEvent("retry", operation);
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
        const backoff = jitter(retryAfterMs);

        if (
          retryAfterMs <= MAX_WORTH_RETRYING_MS &&
          remaining > 0 &&
          spentMs + backoff < TOTAL_BUDGET_MS
        ) {
          trackOriginEvent("retry429", operation);
          void res.body?.cancel().catch(() => {});
          await wait(backoff);
          spentMs += backoff;
          return attempt(remaining - 1);
        }
        void res.body?.cancel().catch(() => {});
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
        const attemptIndex = retries - remaining;
        const backoff = jitter(Math.min(3000, Math.round(300 * Math.pow(2, attemptIndex))));
        if (remaining > 0 && spentMs + backoff < TOTAL_BUDGET_MS) {
          trackOriginEvent("retry", operation);
          void res.body?.cancel().catch(() => {});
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
        void res.body?.cancel().catch(() => {});
        const clientError = res.status >= 400 && res.status < 500;
        onUltimateFailure(operation, clientError ? "client" : "network");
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
        const raw: unknown = await res.json();
        if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
          throw new SyntaxError("AniList returned a malformed response");
        }
        json = raw;
      } catch (error) {
        spentMs += Date.now() - parseStartedAt;
        const attemptIndex = retries - remaining;
        const backoff = jitter(Math.min(3000, Math.round(300 * Math.pow(2, attemptIndex))));
        if (remaining > 0 && spentMs + backoff < TOTAL_BUDGET_MS) {
          trackOriginEvent("retry", operation);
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
        // Best-effort cross-instance mirror: never make a cold render wait on
        // the Runtime Cache write before returning live data.
        runInBackground(rememberSharedLastGood(key, json.data));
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
      const stale = await recoverStale(key, error, operation, queryHash);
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
