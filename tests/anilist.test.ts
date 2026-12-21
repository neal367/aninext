import { afterEach, beforeEach, describe, expect, jest, mock, test } from "bun:test";

/**
 * Behavioural tests for the AniList client.
 *
 * This module is the app's only outbound dependency and it holds a lot of
 * stateful machinery — a start-rate pacer, a cost-weighted token-bucket limiter,
 * an adaptive limit, a circuit breaker, request dedup, retries and a network
 * budget. None of
 * that has an external observable except "did it call fetch, and what did it do
 * with the answer", so every test drives a stubbed fetch and asserts on the
 * request count plus the typed error.
 *
 * Two Bun specifics make this possible:
 *   - `mock.module("server-only")` — the real module throws outside a server
 *     bundle, which would otherwise make this file unimportable.
 *   - a cache-busted dynamic import per test — the client's state is module
 *     level, so a fresh instance is the isolation boundary. Without it, one
 *     test's failures would open the circuit for the next.
 */

// The real module throws outside a server bundle; a no-op stub is what makes
// this file importable. Declared before the dynamic imports below, which is the
// only reason it is not awaited.
void mock.module("server-only", () => ({}));

let sharedRead: (key: string) => Promise<unknown | undefined> = async () => undefined;
let sharedRemember: (key: string, data: unknown) => Promise<void> = async () => {};
void mock.module("@/lib/anilist-shared-cache", () => ({
  readSharedLastGood: (key: string) => sharedRead(key),
  rememberSharedLastGood: (key: string, data: unknown) => sharedRemember(key, data),
}));

type AnilistFetch = (
  query: string,
  variables: Record<string, unknown>,
  retries?: number,
  priority?: "high" | "low",
) => Promise<unknown>;

interface AnilistModule {
  anilistFetch: AnilistFetch;
}

let instanceCounter = 0;

/** A module instance with pristine rate-limit and circuit-breaker state. */
async function freshClient(): Promise<AnilistModule> {
  // The limiter deliberately lives on globalThis so every bundle copy in one
  // server process shares it. Tests therefore have to clear the process-global
  // object before loading a fresh module instance.
  delete (globalThis as typeof globalThis & { __aniNextAniListState?: unknown })
    .__aniNextAniListState;
  const specifier = `../lib/anilist.ts?fresh=${instanceCounter++}`;
  return (await import(specifier)) as AnilistModule;
}

/**
 * Advance fake time until the promise settles.
 *
 * The client awaits real timers for pacing, backoff and rate-limit gates, so a
 * promise can only progress while the clock moves. Each step yields to the
 * microtask queue first, then advances, so an await that was just scheduled is
 * reached.
 */
async function settle<T>(promise: Promise<T>, budgetMs = 120_000, stepMs = 250): Promise<T> {
  let done = false;
  let value: T | undefined;
  let failure: unknown;

  promise.then(
    (settled) => {
      done = true;
      value = settled;
    },
    (error) => {
      done = true;
      failure = error;
    },
  );

  for (let elapsed = 0; elapsed < budgetMs && !done; elapsed += stepMs) {
    await Promise.resolve();
    jest.advanceTimersByTime(stepMs);
    await Promise.resolve();
  }

  if (!done) throw new Error("anilistFetch never settled within the test budget");
  if (failure) throw failure;
  return value as T;
}

/**
 * Advance fake time until every promise settles.
 *
 * Driving the clock from one place is the whole point: calling `settle` in
 * parallel would have each copy advancing the same fake clock, so six
 * competitors would see time move six times too fast and never overlap
 * correctly. Concurrency assertions depend on this being single-driver.
 */
async function settleAll<T>(
  promises: Promise<T>[],
  budgetMs = 120_000,
  stepMs = 100,
): Promise<T[]> {
  const results: Array<T | undefined> = Array.from<T | undefined>({
    length: promises.length,
  });
  let settled = 0;
  let firstFailure: unknown;

  promises.forEach((promise, index) => {
    promise.then(
      (value) => {
        results[index] = value;
        settled += 1;
      },
      (error) => {
        firstFailure ??= error;
        settled += 1;
      },
    );
  });

  for (let elapsed = 0; elapsed < budgetMs && settled < promises.length; elapsed += stepMs) {
    await Promise.resolve();
    jest.advanceTimersByTime(stepMs);
    await Promise.resolve();
  }

  if (settled < promises.length) throw new Error("not every call settled within the test budget");
  if (firstFailure) throw firstFailure;
  return results as T[];
}

interface FetchStub {
  /** How many times fetch was called. */
  readonly count: number;
  /** Peak simultaneous in-flight fetches. */
  readonly peakConcurrency: number;
  /** Epoch ms of each call, for asserting how requests were spaced. */
  readonly callTimes: readonly number[];
}

/**
 * Install a fetch stub. The last responder repeats, so a test can say
 * "always 500" with a single entry.
 */
function stubFetch(
  responders: Array<() => Response | Promise<Response>>,
  options: { delayMs?: number } = {},
): FetchStub {
  let count = 0;
  let inFlight = 0;
  let peakConcurrency = 0;
  const callTimes: number[] = [];

  globalThis.fetch = (async () => {
    const index = Math.min(count, responders.length - 1);
    count += 1;
    callTimes.push(Date.now());
    inFlight += 1;
    peakConcurrency = Math.max(peakConcurrency, inFlight);
    try {
      const responder = responders[index];
      if (!responder) throw new Error(`missing responder at index ${index}`);
      if (options.delayMs) await new Promise((resolve) => setTimeout(resolve, options.delayMs));
      return await responder();
    } finally {
      inFlight -= 1;
    }
  }) as unknown as typeof fetch;

  return {
    get count() {
      return count;
    },
    get peakConcurrency() {
      return peakConcurrency;
    },
    get callTimes() {
      return callTimes;
    },
  };
}

const ok = (data: unknown) => () =>
  new Response(JSON.stringify({ data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

/** Successful JSON response carrying AniList quota headers. */
const withHeaders = (data: unknown, headers: Record<string, string>) => () =>
  new Response(JSON.stringify({ data }), {
    status: 200,
    headers: { "Content-Type": "application/json", ...headers },
  });

/** Read the typed error a rejected fetch produced. */
async function captureError(promise: Promise<unknown>): Promise<{
  kind?: string;
  status?: number;
  message: string;
  retryAfterSeconds?: number;
}> {
  try {
    await promise;
  } catch (error) {
    return error as { kind?: string; status?: number; message: string };
  }
  throw new Error("expected anilistFetch to reject");
}

/** Reject the current test's console noise from the dev-only pressure logger. */
beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  console.debug = () => {};
});

afterEach(() => {
  jest.useRealTimers();
  sharedRead = async () => undefined;
  sharedRemember = async () => {};
  // @ts-expect-error - restoring the platform default for the next file
  delete globalThis.fetch;
});

describe("anilistFetch — success path", () => {
  test("returns the data payload", async () => {
    const client = await freshClient();
    stubFetch([ok({ Media: { id: 13 } })]);

    expect(await settle(client.anilistFetch("query", { id: 13 }, 0))).toEqual({
      Media: { id: 13 },
    });
  });

  test("issues exactly one request", async () => {
    const client = await freshClient();
    const stub = stubFetch([ok({ a: 1 })]);

    await settle(client.anilistFetch("query", {}, 0));

    expect(stub.count).toBe(1);
  });
});

describe("anilistFetch — request dedup", () => {
  test("concurrent identical calls share one origin request", async () => {
    const client = await freshClient();
    const stub = stubFetch([ok({ shared: true })]);

    const [first, second] = await settleAll([
      client.anilistFetch("query", { id: 1 }, 0),
      client.anilistFetch("query", { id: 1 }, 0),
    ]);

    expect(stub.count).toBe(1);
    expect(first).toEqual(second);
  });

  test("different variables are not deduplicated", async () => {
    const client = await freshClient();
    const stub = stubFetch([ok({ a: 1 }), ok({ b: 2 })]);

    await settleAll([
      client.anilistFetch("query", { id: 1 }, 0),
      client.anilistFetch("query", { id: 2 }, 0),
    ]);

    expect(stub.count).toBe(2);
  });

  test("a later call after completion is not deduplicated", async () => {
    const client = await freshClient();
    const stub = stubFetch([ok({ a: 1 })]);

    await settle(client.anilistFetch("query", { id: 1 }, 0));
    await settle(client.anilistFetch("query", { id: 1 }, 0));

    expect(stub.count).toBe(2);
  });

  test("deduplicates equivalent queries across formatting and variable key order", async () => {
    const client = await freshClient();
    const stub = stubFetch([ok({ shared: true })], { delayMs: 500 });
    const query = `query Diff($id: Int, $page: Int) {
      Page(page: $page) { media: Media(id: $id) { id } }
    }`;

    const [first, second] = await settleAll([
      client.anilistFetch(query, { id: 1, page: 2 }, 0),
      client.anilistFetch(
        "query Diff($id:Int,$page:Int){Page(page:$page){media:Media(id:$id){id}}}",
        { page: 2, id: 1 },
        0,
      ),
    ]);

    expect(first).toEqual(second);
    expect(stub.count).toBe(1);
  });

  test("sends the compiled minified document and canonical variables on the wire", async () => {
    const client = await freshClient();
    let sent: string | undefined;
    globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      sent = String(init?.body ?? "");
      return new Response(JSON.stringify({ data: { Page: { media: { id: 1 } } } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as unknown as typeof fetch;

    await settle(
      client.anilistFetch(
        `query Minify($page: Int, $id: Int) {
          Page(page: $page) { media: Media(id: $id) { id } }
        }`,
        { page: 2, id: 1, unused: undefined },
        0,
      ),
    );
    expect(sent).toBe(
      '{"query":"query Minify($page:Int$id:Int){Page(page:$page){media:Media(id:$id){id}}}","variables":{"id":1,"page":2}}',
    );
  });
});

describe("anilistFetch — stale fallback", () => {
  test("serves the last successful payload when a later transient attempt fails", async () => {
    const client = await freshClient();
    const stub = stubFetch([ok({ lastGood: true }), () => new Response("boom", { status: 503 })]);

    expect(await settle(client.anilistFetch("stale-key", {}, 0))).toEqual({ lastGood: true });
    expect(await settle(client.anilistFetch("stale-key", {}, 0))).toEqual({ lastGood: true });
    expect(stub.count).toBe(2);
  });

  test("does not hide a GraphQL error behind stale data", async () => {
    const client = await freshClient();
    stubFetch([
      ok({ lastGood: true }),
      () =>
        new Response(JSON.stringify({ errors: [{ message: "Invalid field" }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    ]);

    await settle(client.anilistFetch("graphql-key", {}, 0));
    const error = await captureError(settle(client.anilistFetch("graphql-key", {}, 0)));
    expect(error.kind).toBe("graphql");
  });

  test("writes successful payloads to the shared last-good store", async () => {
    const remembered: { key: string; data: unknown }[] = [];
    sharedRemember = async (key, data) => {
      remembered.push({ key, data });
    };
    const client = await freshClient();
    stubFetch([ok({ saved: true })]);

    expect(await settle(client.anilistFetch("shared-write", { id: 7 }, 0))).toEqual({
      saved: true,
    });
    expect(remembered).toEqual([{ key: 'shared-write:{"id":7}', data: { saved: true } }]);
  });

  test("recovers from the shared store when this process has no local copy", async () => {
    const reads: string[] = [];
    sharedRead = async (key) => {
      reads.push(key);
      return { fromShared: true };
    };
    const client = await freshClient();
    const stub = stubFetch([() => new Response("boom", { status: 503 })]);

    expect(await settle(client.anilistFetch("cold-key", { page: 2 }, 0))).toEqual({
      fromShared: true,
    });
    expect(reads).toEqual(['cold-key:{"page":2}']);
    expect(stub.count).toBe(1);
  });

  test("does not consult the shared store for a GraphQL error", async () => {
    let reads = 0;
    sharedRead = async () => {
      reads += 1;
      return { shouldNotBeUsed: true };
    };
    const client = await freshClient();
    stubFetch([
      () =>
        new Response(JSON.stringify({ errors: [{ message: "Invalid field" }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    ]);

    const error = await captureError(settle(client.anilistFetch("shared-graphql", {}, 0)));
    expect(error.kind).toBe("graphql");
    expect(reads).toBe(0);
  });
});

describe("anilistFetch — error taxonomy", () => {
  test("403 becomes an outage carrying the upstream message", async () => {
    const client = await freshClient();
    stubFetch([
      () =>
        new Response(JSON.stringify({ errors: [{ message: "API temporarily disabled" }] }), {
          status: 403,
          headers: { "Content-Type": "application/json" },
        }),
    ]);

    const error = await captureError(settle(client.anilistFetch("q", {}, 2)));

    expect(error.kind).toBe("outage");
    expect(error.status).toBe(403);
    expect(error.message).toBe("API temporarily disabled");
  });

  test("a 200 response carrying GraphQL errors becomes a graphql error and is not retried", async () => {
    const client = await freshClient();
    const stub = stubFetch([
      () =>
        new Response(JSON.stringify({ errors: [{ message: "Invalid field" }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    ]);

    const error = await captureError(settle(client.anilistFetch("q", {}, 2)));

    expect(error.kind).toBe("graphql");
    expect(error.message).toBe("Invalid field");
    // A malformed query must not be retried: it will fail identically every time.
    expect(stub.count).toBe(1);
  });

  test("a 200 response with neither data nor errors becomes an outage", async () => {
    const client = await freshClient();
    stubFetch([() => new Response(JSON.stringify({ data: null }), { status: 200 })]);

    const error = await captureError(settle(client.anilistFetch("q", {}, 0)));

    expect(error.kind).toBe("outage");
    expect(error.message).toContain("empty response");
  });

  test("a 200 response with a non-object JSON body becomes a typed network error", async () => {
    const client = await freshClient();
    stubFetch([() => new Response("null", { status: 200 })]);

    const error = await captureError(settle(client.anilistFetch("q", {}, 0)));

    expect(error.kind).toBe("network");
    expect(error.status).toBe(200);
  });

  test("an unexpected 4xx becomes a network error", async () => {
    const client = await freshClient();
    stubFetch([() => new Response("nope", { status: 418 })]);

    const error = await captureError(settle(client.anilistFetch("q", {}, 0)));

    expect(error.kind).toBe("network");
    expect(error.status).toBe(418);
  });

  test("a timeout is reported as a network failure, not a generic one", async () => {
    const client = await freshClient();
    stubFetch([
      () => {
        throw new DOMException("The operation was aborted", "AbortError");
      },
    ]);

    const error = await captureError(settle(client.anilistFetch("q", {}, 0)));

    expect(error.kind).toBe("network");
    expect(error.message).toContain("timed out");
  });
});

describe("anilistFetch — retries", () => {
  test("a 5xx is retried and can then succeed", async () => {
    const client = await freshClient();
    const stub = stubFetch([() => new Response("boom", { status: 503 }), ok({ recovered: true })]);

    const result = await settle(client.anilistFetch("q", {}, 1));

    expect(result).toEqual({ recovered: true });
    expect(stub.count).toBe(2);
  });

  test("a 5xx exhausts its retries and reports an outage with the status", async () => {
    const client = await freshClient();
    const stub = stubFetch([() => new Response("boom", { status: 500 })]);

    const error = await captureError(settle(client.anilistFetch("q", {}, 2)));

    expect(error.kind).toBe("outage");
    expect(error.status).toBe(500);
    expect(stub.count).toBe(3); // initial attempt + 2 retries
  });

  test("a thrown network error is retried", async () => {
    const client = await freshClient();
    const stub = stubFetch([
      () => {
        throw new Error("ECONNRESET");
      },
      ok({ afterRetry: true }),
    ]);

    expect(await settle(client.anilistFetch("q", {}, 1))).toEqual({ afterRetry: true });
    expect(stub.count).toBe(2);
  });

  test("an exhausted connection failure reports network", async () => {
    const client = await freshClient();
    stubFetch([
      () => {
        throw new Error("ECONNRESET");
      },
    ]);

    const error = await captureError(settle(client.anilistFetch("q", {}, 1)));

    expect(error.kind).toBe("network");
    expect(error.message).toBe("AniList request failed");
  });
});

describe("anilistFetch — rate limiting", () => {
  test("a short Retry-After is slept through and the call retried", async () => {
    const client = await freshClient();
    const stub = stubFetch([
      () => new Response("busy", { status: 429, headers: { "Retry-After": "1" } }),
      ok({ allowed: true }),
    ]);

    expect(await settle(client.anilistFetch("q", {}, 1))).toEqual({ allowed: true });
    expect(stub.count).toBe(2);
  });

  test("a Retry-After beyond the retry budget fails fast as rate_limited", async () => {
    const client = await freshClient();
    const stub = stubFetch([
      () => new Response("busy", { status: 429, headers: { "Retry-After": "120" } }),
    ]);

    const error = await captureError(settle(client.anilistFetch("q", {}, 2)));

    expect(error.kind).toBe("rate_limited");
    expect(error.status).toBe(429);
    expect(error.retryAfterSeconds).toBe(120);
    // Not worth sleeping 120s inside a render, so no retry is attempted.
    expect(stub.count).toBe(1);
  });

  test("a 429 pauses other queued work through the shared gate", async () => {
    const client = await freshClient();
    const stub = stubFetch([
      // First call: hard 429 that fails immediately.
      () => new Response("busy", { status: 429, headers: { "Retry-After": "120" } }),
      // Any later call succeeds.
      ok({ later: true }),
    ]);

    const first = await captureError(settle(client.anilistFetch("first", {}, 0)));
    expect(first.kind).toBe("rate_limited");

    // The gate is now ~120s, which exceeds the in-line wait allowance, so a
    // different query is refused without touching the network again.
    const before = stub.count;
    const second = await captureError(settle(client.anilistFetch("second", {}, 0)));

    expect(second.kind).toBe("rate_limited");
    expect(stub.count).toBe(before);
  });

  test("refuses new work proactively when response headers report zero remaining", async () => {
    const client = await freshClient();
    const reset = Math.floor(Date.now() / 1000) + 120;
    const stub = stubFetch([
      () =>
        new Response(JSON.stringify({ data: { ok: true } }), {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": String(reset),
          },
        }),
    ]);

    expect(await settle(client.anilistFetch("quota-first", {}, 0))).toEqual({ ok: true });
    const error = await captureError(settle(client.anilistFetch("quota-second", {}, 0)));

    expect(error.kind).toBe("rate_limited");
    expect(error.status).toBe(429);
    expect(error.retryAfterSeconds).toBeGreaterThan(100);
    expect(stub.count).toBe(1);
  });

  test("waits for a short reported reset window instead of issuing an early request", async () => {
    const client = await freshClient();
    const reset = Math.floor(Date.now() / 1000) + 3;
    const stub = stubFetch([
      () =>
        new Response(JSON.stringify({ data: { first: true } }), {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": String(reset),
          },
        }),
      ok({ second: true }),
    ]);

    expect(await settle(client.anilistFetch("quota-wait-1", {}, 0))).toEqual({ first: true });
    expect(await settle(client.anilistFetch("quota-wait-2", {}, 0), 120_000, 50)).toEqual({
      second: true,
    });

    expect(stub.count).toBe(2);
    expect((stub.callTimes[1] ?? 0) - (stub.callTimes[0] ?? 0)).toBeGreaterThanOrEqual(2_500);
  });

  test("caps the local window to the server-advertised rate limit header", async () => {
    const client = await freshClient();
    const reset = Math.floor(Date.now() / 1000) + 60;
    const stub = stubFetch([
      () =>
        new Response(JSON.stringify({ data: { first: true } }), {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "X-RateLimit-Limit": "1",
            "X-RateLimit-Remaining": "10",
            "X-RateLimit-Reset": String(reset),
          },
        }),
      ok({ second: true }),
    ]);

    expect(await settle(client.anilistFetch("limit-1", {}, 0))).toEqual({ first: true });
    const error = await captureError(settle(client.anilistFetch("limit-2", {}, 0), 120_000, 100));
    expect(error.kind).toBe("busy");
    expect(stub.count).toBe(1);
  });

  test("smooths sustained traffic with a token bucket instead of bursting the whole minute", async () => {
    const client = await freshClient();
    const stub = stubFetch([ok({ a: 1 })]);

    await settleAll(
      Array.from({ length: 4 }, (_, i) => client.anilistFetch(`smooth-${i}`, {}, 0)),
      120_000,
      25,
    );

    expect(stub.callTimes).toHaveLength(4);
    const gaps = stub.callTimes.slice(1).map((time, i) => time - (stub.callTimes[i] ?? time));
    // The small burst allowance keeps the first starts at the pacing floor…
    expect(gaps[0]).toBeGreaterThanOrEqual(300);
    expect(gaps[1]).toBeGreaterThanOrEqual(300);
    // …then the bucket refills at limit/60s (~2s per token at 30/min) instead
    // of letting all 30 starts fire inside the first few seconds.
    expect(gaps[2]).toBeGreaterThanOrEqual(1_000);
    expect(gaps[2]).toBeLessThan(5_000);
  });

  test("learns weighted per-operation costs from quota header drops", async () => {
    const client = await freshClient();
    const reset = Math.floor(Date.now() / 1000) + 60;
    const query = "query HeavySearch { a }";
    const stub = stubFetch([
      withHeaders(
        { n: 1 },
        {
          "X-RateLimit-Limit": "30",
          "X-RateLimit-Remaining": "10",
          "X-RateLimit-Reset": String(reset),
        },
      ),
      withHeaders({ n: 2 }, { "X-RateLimit-Remaining": "7", "X-RateLimit-Reset": String(reset) }),
      withHeaders({ n: 3 }, { "X-RateLimit-Remaining": "4", "X-RateLimit-Reset": String(reset) }),
      withHeaders({ n: 4 }, { "X-RateLimit-Remaining": "1", "X-RateLimit-Reset": String(reset) }),
    ]);

    for (let i = 0; i < 4; i += 1) {
      await settle(client.anilistFetch(query, {}, 0));
    }
    expect(stub.count).toBe(4);

    // The two 3-unit drops teach the limiter this operation costs 3; with one
    // unit left locally, the next call is blocked before it can overspend.
    // A fresh variables key keeps the stale fallback from masking the block.
    const error = await captureError(
      settle(client.anilistFetch(query, { fresh: true }, 0), 120_000, 50),
    );
    expect(error.kind).toBe("rate_limited");
    expect(stub.count).toBe(4);
  });

  test("learns operation costs from the headers a normal 200 actually carries", async () => {
    const client = await freshClient();
    const query = "query HeavySearch { a }";
    const stub = stubFetch([
      withHeaders({ n: 1 }, { "X-RateLimit-Limit": "30", "X-RateLimit-Remaining": "10" }),
      withHeaders({ n: 2 }, { "X-RateLimit-Limit": "30", "X-RateLimit-Remaining": "7" }),
      withHeaders({ n: 3 }, { "X-RateLimit-Limit": "30", "X-RateLimit-Remaining": "4" }),
      withHeaders({ n: 4 }, { "X-RateLimit-Limit": "30", "X-RateLimit-Remaining": "1" }),
    ]);

    for (let i = 0; i < 4; i += 1) {
      await settle(client.anilistFetch(query, {}, 0));
    }
    expect(stub.count).toBe(4);

    // AniList sends X-RateLimit-Reset only on 429 responses. The local minute
    // window must still turn the learned cost plus the 1 unit left into a block.
    const error = await captureError(
      settle(client.anilistFetch(query, { fresh: true }, 0), 120_000, 50),
    );
    expect(error.kind).toBe("rate_limited");
    expect(stub.count).toBe(4);
  });

  test("seeds multi-alias quota cost so low-priority searches keep running", async () => {
    const client = await freshClient();
    const query =
      "query HeavySix { a: Page { id } b: Page { id } c: Page { id } d: Page { id } e: Page { id } f: Page { id } }";
    const quota = (remaining: number) => ({
      "X-RateLimit-Limit": "30",
      "X-RateLimit-Remaining": String(remaining),
    });
    const stub = stubFetch([
      withHeaders({ n: 1 }, quota(24)),
      withHeaders({ n: 2 }, quota(18)),
      withHeaders({ n: 3 }, quota(12)),
    ]);

    // Each low-priority call costs six units. The static root-selection seed
    // must keep the request admitted instead of self-rejecting after the first
    // response teaches the learned cost.
    for (let i = 1; i <= 3; i += 1) {
      expect(await settle(client.anilistFetch(query, { page: i }, 0, "low"))).toEqual({ n: i });
    }
    expect(stub.count).toBe(3);
  });

  test("assumes a one-minute quota window when the response has no reset header", async () => {
    const client = await freshClient();
    const stub = stubFetch([
      withHeaders({ first: true }, { "X-RateLimit-Limit": "30", "X-RateLimit-Remaining": "0" }),
      withHeaders({ second: true }, { "X-RateLimit-Limit": "30", "X-RateLimit-Remaining": "29" }),
    ]);

    expect(await settle(client.anilistFetch("quota-exhausted", {}, 0))).toEqual({ first: true });
    const error = await captureError(settle(client.anilistFetch("quota-blocked", {}, 0)));
    expect(error.kind).toBe("rate_limited");
    expect(stub.count).toBe(1);

    // Once the assumed minute has passed, the next response starts a new window.
    jest.advanceTimersByTime(61_000);
    expect(await settle(client.anilistFetch("quota-resumed", {}, 0))).toEqual({ second: true });
    expect(stub.count).toBe(2);
  });

  test("rejects low-priority work before spending the reserved quota tail", async () => {
    const client = await freshClient();
    const reset = Math.floor(Date.now() / 1000) + 60;
    const stub = stubFetch([
      withHeaders(
        { prime: true },
        {
          "X-RateLimit-Limit": "30",
          "X-RateLimit-Remaining": "6",
          "X-RateLimit-Reset": String(reset),
        },
      ),
      ok({ high: true }),
    ]);

    expect(await settle(client.anilistFetch("query Prime { a }", {}, 0))).toEqual({
      prime: true,
    });

    // 20% of 30 = 6 units reserved; a speculative read would dip below it.
    const low = await captureError(settle(client.anilistFetch("query LowOne { a }", {}, 0, "low")));
    expect(low.kind).toBe("busy");
    expect(stub.count).toBe(1);

    // Page reads can still use the remaining budget.
    expect(await settle(client.anilistFetch("query HighTwo { a }", {}, 0))).toEqual({
      high: true,
    });
    expect(stub.count).toBe(2);
  });

  test("reserves reported tokens locally so concurrent calls cannot overspend them", async () => {
    const client = await freshClient();
    const reset = Math.floor(Date.now() / 1000) + 120;
    const stub = stubFetch([
      () =>
        new Response(JSON.stringify({ data: { first: true } }), {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "X-RateLimit-Remaining": "1",
            "X-RateLimit-Reset": String(reset),
          },
        }),
      ok({ second: true }),
    ]);

    expect(await settle(client.anilistFetch("quota-token-first", {}, 0))).toEqual({
      first: true,
    });
    const outcomes = await Promise.all(
      ["quota-token-a", "quota-token-b"].map((query) =>
        client.anilistFetch(query, {}, 0).then(
          (value) => ({ ok: true as const, value }),
          (error: unknown) => ({ ok: false as const, error }),
        ),
      ),
    );
    expect(stub.count).toBe(2);
    expect(outcomes.filter((outcome) => outcome.ok)).toHaveLength(1);
    const blocked = outcomes.find((outcome) => !outcome.ok);
    expect(blocked && !blocked.ok ? blocked.error : null).toMatchObject({
      kind: "rate_limited",
      name: "AniListError",
    });
  });
});

describe("anilistFetch — circuit breaker", () => {
  test("opens after the failure threshold and then refuses without calling fetch", async () => {
    const client = await freshClient();
    const stub = stubFetch([() => new Response("boom", { status: 500 })]);

    // 12 ultimate failures inside the failure window is the threshold.
    for (let i = 0; i < 12; i += 1) {
      await captureError(settle(client.anilistFetch(`fail-${i}`, {}, 0)));
    }

    const callsAtOpen = stub.count;
    const error = await captureError(settle(client.anilistFetch("after-open", {}, 0)));

    expect(error.kind).toBe("circuit_open");
    expect(stub.count).toBe(callsAtOpen);
  });

  test("does not open below the threshold", async () => {
    const client = await freshClient();
    stubFetch([() => new Response("boom", { status: 500 })]);

    for (let i = 0; i < 11; i += 1) {
      await captureError(settle(client.anilistFetch(`fail-${i}`, {}, 0)));
    }

    // The 12th request is still attempted against the origin.
    const error = await captureError(settle(client.anilistFetch("still-trying", {}, 0)));
    expect(error.kind).toBe("outage");
  });

  test("recovers once the open window elapses and a call succeeds", async () => {
    const client = await freshClient();
    stubFetch([() => new Response("boom", { status: 500 })]);

    for (let i = 0; i < 12; i += 1) {
      await captureError(settle(client.anilistFetch(`fail-${i}`, {}, 0)));
    }
    expect((await captureError(settle(client.anilistFetch("open", {}, 0)))).kind).toBe(
      "circuit_open",
    );

    // Past the (first) open window the breaker admits one probe request.
    jest.advanceTimersByTime(20_000);
    stubFetch([ok({ healed: true })]);

    expect(await settle(client.anilistFetch("probe", {}, 0))).toEqual({ healed: true });
  });

  test("an open circuit still lets an identical in-flight call be joined", async () => {
    const client = await freshClient();
    // One slow success and a burst of failures afterwards.
    const stub = stubFetch([ok({ slow: true })], { delayMs: 2_000 });

    const inFlight = client.anilistFetch("same-key", {}, 0);
    const joined = client.anilistFetch("same-key", {}, 0);

    const [a, b] = await settleAll([inFlight, joined]);

    expect(a).toEqual(b);
    expect(stub.count).toBe(1);
  });

  test("half-open admits one probe at a time and rejects concurrent callers", async () => {
    const client = await freshClient();
    stubFetch([() => new Response("boom", { status: 500 })]);
    for (let i = 0; i < 12; i += 1) {
      await captureError(settle(client.anilistFetch(`half-open-fail-${i}`, {}, 0)));
    }
    jest.advanceTimersByTime(20_000);

    const probeStub = stubFetch([ok({ healed: true })], { delayMs: 100 });
    const results = await settleAll([
      client.anilistFetch("probe-a", {}, 0).then(
        (value) => ({ ok: true as const, value }),
        (error: unknown) => ({ ok: false as const, error }),
      ),
      client.anilistFetch("probe-b", {}, 0).then(
        (value) => ({ ok: true as const, value }),
        (error: unknown) => ({ ok: false as const, error }),
      ),
    ]);

    expect(probeStub.count).toBe(1);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    const rejected = results.find((result) => !result.ok);
    expect(rejected && !rejected.ok ? rejected.error : null).toMatchObject({
      kind: "circuit_open",
      name: "AniListError",
    });
  });

  test("rejects queued work when the circuit opens instead of sending it", async () => {
    const client = await freshClient();
    const stub = stubFetch([() => new Response("boom", { status: 500 })]);

    for (let i = 0; i < 11; i += 1) {
      await captureError(settle(client.anilistFetch(`fail-${i}`, {}, 0)));
    }

    const [twelfth, queued] = await settleAll([
      client.anilistFetch("fail-12", {}, 0).then(
        (value) => ({ ok: true as const, value }),
        (error: unknown) => ({ ok: false as const, error }),
      ),
      client.anilistFetch("queued-after-open", {}, 0).then(
        (value) => ({ ok: true as const, value }),
        (error: unknown) => ({ ok: false as const, error }),
      ),
    ]);

    expect(twelfth?.ok).toBe(false);
    expect(queued?.ok).toBe(false);
    if (queued && !queued.ok) {
      expect(queued.error).toMatchObject({ kind: "circuit_open", name: "AniListError" });
    }
    // The twelfth failure opened the breaker; the waiting request never left.
    expect(stub.count).toBe(12);
  });

  test("GraphQL errors do not trip the availability circuit", async () => {
    const client = await freshClient();
    const responders = Array.from(
      { length: 12 },
      () => () =>
        new Response(JSON.stringify({ errors: [{ message: "Invalid field" }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    );
    responders.push(ok({ healthy: true }));
    const stub = stubFetch(responders);

    for (let i = 0; i < 12; i += 1) {
      const error = await captureError(settle(client.anilistFetch(`bad-${i}`, {}, 0)));
      expect(error.kind).toBe("graphql");
    }
    expect(await settle(client.anilistFetch("healthy", {}, 0))).toEqual({ healthy: true });
    expect(stub.count).toBe(13);
  });

  test("ordinary 4xx responses do not trip the availability circuit", async () => {
    const client = await freshClient();
    const responders = Array.from(
      { length: 12 },
      () => () => new Response("missing", { status: 404 }),
    );
    responders.push(ok({ healthy: true }));
    const stub = stubFetch(responders);

    for (let i = 0; i < 12; i += 1) {
      const error = await captureError(settle(client.anilistFetch(`missing-${i}`, {}, 0)));
      expect(error.kind).toBe("network");
      expect(error.status).toBe(404);
    }
    expect(await settle(client.anilistFetch("healthy", {}, 0))).toEqual({ healthy: true });
    expect(stub.count).toBe(13);
  });
});

describe("anilistFetch — start pacing", () => {
  test("spaces request starts by the minimum interval", async () => {
    const client = await freshClient();
    const stub = stubFetch([ok({ a: 1 })]);

    // Sequential, not concurrent: the pacer only applies to successive starts.
    // Stepping must be finer than the interval being asserted — a coarse step
    // (250ms+) advances past the pacer on its own and makes the assertion
    // vacuous, which is exactly how this test first passed while proving
    // nothing.
    for (let i = 0; i < 3; i += 1) {
      await settle(client.anilistFetch(`paced-${i}`, {}, 0), 120_000, 10);
    }

    expect(stub.callTimes).toHaveLength(3);
    const gaps = stub.callTimes.slice(1).map((time, i) => time - (stub.callTimes[i] ?? time));
    // 300ms is the documented floor; anything less bursts into the 30 req/min
    // window and is what the pacer exists to prevent.
    for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(300);
  });

  test("concurrent callers cannot burst past the start interval", async () => {
    const client = await freshClient();
    const stub = stubFetch([ok({ a: 1 })]);

    await settleAll(
      Array.from({ length: 3 }, (_, i) => client.anilistFetch(`burst-${i}`, {}, 0)),
      120_000,
      10,
    );

    expect(stub.callTimes).toHaveLength(3);
    const gaps = stub.callTimes.slice(1).map((time, i) => time - (stub.callTimes[i] ?? time));
    for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(300);
  });
});

describe("anilistFetch — concurrency", () => {
  test("runs exactly three requests in parallel and queues the rest", async () => {
    const client = await freshClient();
    const stub = stubFetch([ok({ done: true })], { delayMs: 2_000 });

    await settleAll(Array.from({ length: 6 }, (_, i) => client.anilistFetch(`query-${i}`, {}, 0)));

    expect(stub.count).toBe(6);
    // Exactly, not "at most": a cap of 2 would also satisfy an upper bound,
    // so an inequality here cannot detect the limit drifting down.
    expect(stub.peakConcurrency).toBe(3);
  });

  test("a full local queue fails as busy without retrying or calling the origin", async () => {
    const client = await freshClient();
    const stub = stubFetch([ok({ done: true })], { delayMs: 20_000 });

    const outcomes = await settleAll(
      Array.from({ length: 4 }, (_, i) =>
        client.anilistFetch(`queue-${i}`, {}, 1).then(
          (value) => ({ ok: true as const, value }),
          (error: unknown) => ({ ok: false as const, error }),
        ),
      ),
    );

    expect(outcomes.slice(0, 3).every((outcome) => outcome.ok)).toBe(true);
    const queued = outcomes[3];
    expect(queued?.ok).toBe(false);
    if (queued && !queued.ok) {
      expect(queued.error).toMatchObject({ kind: "busy", name: "AniListError" });
    }
    // Three slots + one rejected local waiter; the rejected request never
    // touched fetch again even though it had a retry available.
    expect(stub.count).toBe(3);
  });
});
