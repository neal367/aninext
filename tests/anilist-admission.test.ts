import { describe, expect, test } from "bun:test";

import {
  MAX_OPERATION_COST,
  evaluateAdmission,
  nextOperationCost,
  reserveForLimit,
  syncTokens,
  tokenCapacity,
  type AdmissionCandidate,
  type AdmissionState,
} from "@/lib/anilist-admission";

const NOW = 1_000_000_000;

function state(overrides: Partial<AdmissionState> = {}): AdmissionState {
  return {
    effectiveLimit: 30,
    serverLimit: 30,
    tokens: 3,
    tokensUpdatedAt: NOW,
    // Pacing floor already cleared unless a test overrides it.
    lastRequestStartMs: NOW - 10_000,
    quotaRemaining: null,
    quotaResetAtMs: 0,
    ...overrides,
  };
}

function candidate(overrides: Partial<AdmissionCandidate> = {}): AdmissionCandidate {
  return { operation: "TestQuery", priority: "high", cost: 1, ...overrides };
}

describe("admission policy — token bucket", () => {
  test("token capacity follows the live limit and caps bursts at 3", () => {
    expect(tokenCapacity(1)).toBe(1);
    expect(tokenCapacity(2)).toBe(2);
    expect(tokenCapacity(30)).toBe(3);
    expect(tokenCapacity(120)).toBe(3);
  });

  test("syncTokens refills at the live per-minute rate and clamps to capacity", () => {
    expect(syncTokens(10, NOW, 30, NOW)).toEqual({ tokens: 3, tokensUpdatedAt: NOW });
    const refilled = syncTokens(0, NOW, 30, NOW + 2_000);
    expect(refilled.tokens).toBeCloseTo(1, 5);
    expect(refilled.tokensUpdatedAt).toBe(NOW + 2_000);
    // Never refills a bucket below its current amount under a smaller limit.
    expect(syncTokens(5, NOW, 1, NOW).tokens).toBe(1);
  });

  test("negative balances are burst debt that refills toward the capacity", () => {
    const repaid = syncTokens(-4, NOW, 30, NOW + 4_000);
    expect(repaid.tokens).toBeCloseTo(-2, 5);
    const capped = syncTokens(-1, NOW, 30, NOW + 60_000);
    expect(capped.tokens).toBe(3);
  });

  test("admits a healthy request and spends one token", () => {
    const decision = evaluateAdmission(state(), candidate(), NOW);
    expect(decision).toEqual({
      action: "admit",
      tokens: 2,
      tokensUpdatedAt: NOW,
      quotaRemaining: null,
    });
  });

  test("combines the start-floor and token-refill waits with max", () => {
    const pacing = evaluateAdmission(state({ lastRequestStartMs: NOW - 100 }), candidate(), NOW);
    expect(pacing.action).toBe("wait");
    if (pacing.action === "wait") {
      expect(pacing.waitMs).toBe(200);
      expect(pacing.quotaDeferred).toBe(false);
    }

    const tokens = evaluateAdmission(state({ tokens: 0, tokensUpdatedAt: NOW }), candidate(), NOW);
    expect(tokens.action).toBe("wait");
    if (tokens.action === "wait") {
      // One token at 30/min (0.5/s) = 2000ms, plus the 5ms scheduling pad.
      expect(tokens.waitMs).toBe(2005);
    }

    // Both obstacles: wait for the larger one, not their sum.
    const both = evaluateAdmission(
      state({ lastRequestStartMs: NOW - 100, tokens: 0 }),
      candidate(),
      NOW,
    );
    expect(both.action).toBe("wait");
    if (both.action === "wait") expect(both.waitMs).toBe(2005);
  });

  test("a heavy operation waits for a full bucket and carries the excess as debt", () => {
    const before = evaluateAdmission(
      state({ tokens: 0, tokensUpdatedAt: NOW }),
      candidate({ cost: 7 }),
      NOW,
    );
    expect(before.action).toBe("wait");
    if (before.action === "wait") expect(before.waitMs).toBeGreaterThan(5_000);

    const full = evaluateAdmission(
      state({ tokens: 3, tokensUpdatedAt: NOW }),
      candidate({ cost: 7 }),
      NOW,
    );
    expect(full.action).toBe("admit");
    if (full.action === "admit") expect(full.tokens).toBe(-4);

    const next = evaluateAdmission(
      state({ tokens: -4, tokensUpdatedAt: NOW }),
      candidate({ cost: 7 }),
      NOW,
    );
    expect(next.action).toBe("wait");
    if (next.action === "wait") expect(next.waitMs).toBe(14_005);
  });
});

describe("admission policy — quota gates", () => {
  test("reserves the request's cost from the current reset window", () => {
    const decision = evaluateAdmission(
      state({ quotaRemaining: 5, quotaResetAtMs: NOW + 60_000 }),
      candidate({ cost: 2 }),
      NOW,
    );
    expect(decision.action).toBe("admit");
    if (decision.action === "admit") expect(decision.quotaRemaining).toBe(3);
  });

  test("waits out a short reset window and flags quotaDeferred", () => {
    const decision = evaluateAdmission(
      state({ quotaRemaining: 1, quotaResetAtMs: NOW + 3_000 }),
      candidate({ cost: 3 }),
      NOW,
    );
    expect(decision.action).toBe("wait");
    if (decision.action === "wait") {
      expect(decision.waitMs).toBe(3_000);
      expect(decision.quotaDeferred).toBe(true);
    }
  });

  test("rejects a long reset window as rate_limited / quotaBlocked", () => {
    const decision = evaluateAdmission(
      state({ quotaRemaining: 1, quotaResetAtMs: NOW + 60_000 }),
      candidate({ cost: 3 }),
      NOW,
    );
    expect(decision).toEqual({
      action: "reject",
      event: "quotaBlocked",
      error: {
        kind: "rate_limited",
        message: "AniList rate limit hit",
        retryAfterSeconds: 60,
        status: 429,
      },
    });
  });
});

describe("admission policy — priority reserve", () => {
  test("reserve is 20% of the limit with a floor of one unit", () => {
    expect(reserveForLimit(1)).toBe(1);
    expect(reserveForLimit(5)).toBe(1);
    expect(reserveForLimit(30)).toBe(6);
    expect(reserveForLimit(90)).toBe(18);
  });

  test("rejects low-priority work that would dip into the reported-quota tail", () => {
    const base = state({ quotaRemaining: 6, quotaResetAtMs: NOW + 60_000 });

    const low = evaluateAdmission(base, candidate({ priority: "low" }), NOW);
    expect(low).toEqual({
      action: "reject",
      event: "priorityBlocked",
      error: { kind: "busy", message: "AniList quota reserve held for page reads" },
    });

    const high = evaluateAdmission(base, candidate({ priority: "high" }), NOW);
    expect(high.action).toBe("admit");
    if (high.action === "admit") expect(high.quotaRemaining).toBe(5);
  });

  test("low-priority work still waits rather than rejecting on a short quota reset", () => {
    const decision = evaluateAdmission(
      state({ quotaRemaining: 0, quotaResetAtMs: NOW + 3_000 }),
      candidate({ priority: "low" }),
      NOW,
    );
    expect(decision.action).toBe("wait");
    if (decision.action === "wait") expect(decision.quotaDeferred).toBe(true);
  });

  test("low-priority work needs one extra local token; high-priority work does not", () => {
    const almostEmpty = state({ tokens: 1, tokensUpdatedAt: NOW });

    const high = evaluateAdmission(almostEmpty, candidate({ priority: "high" }), NOW);
    expect(high.action).toBe("admit");

    const low = evaluateAdmission(almostEmpty, candidate({ priority: "low" }), NOW);
    expect(low.action).toBe("wait");
    if (low.action === "wait") expect(low.waitMs).toBeGreaterThanOrEqual(2_000);

    const twoTokens = state({ tokens: 2, tokensUpdatedAt: NOW });
    const lowReady = evaluateAdmission(twoTokens, candidate({ priority: "low" }), NOW);
    expect(lowReady.action).toBe("admit");
    if (lowReady.action === "admit") expect(lowReady.tokens).toBe(1);
  });

  test("heavy low-priority work waits for a full bucket instead of being rejected forever", () => {
    const base = state({ quotaRemaining: 25, quotaResetAtMs: NOW + 60_000 });
    const waiting = evaluateAdmission(
      { ...base, tokens: 1, tokensUpdatedAt: NOW },
      candidate({ priority: "low", cost: 6 }),
      NOW,
    );
    expect(waiting.action).toBe("wait");

    const admitted = evaluateAdmission(base, candidate({ priority: "low", cost: 6 }), NOW);
    expect(admitted.action).toBe("admit");
    if (admitted.action === "admit") {
      expect(admitted.tokens).toBe(-3);
      expect(admitted.quotaRemaining).toBe(19);
    }
  });

  test("rejects low-priority work immediately when the bucket cannot hold its reserve", () => {
    const decision = evaluateAdmission(
      state({ effectiveLimit: 1, tokens: 1 }),
      candidate({ priority: "low" }),
      NOW,
    );
    expect(decision).toEqual({
      action: "reject",
      event: "priorityBlocked",
      error: { kind: "busy", message: "AniList quota reserve held for page reads" },
    });
  });
});

describe("cost learning", () => {
  test("smooths observed drops, clamps to 1..MAX_OPERATION_COST, and converges", () => {
    expect(nextOperationCost(1, 3)).toBe(2);
    expect(nextOperationCost(2, 3)).toBe(3);
    expect(nextOperationCost(3, 3)).toBe(3);
    expect(nextOperationCost(3, 1)).toBe(2);
    expect(nextOperationCost(2, 1)).toBe(2);
    expect(nextOperationCost(MAX_OPERATION_COST, MAX_OPERATION_COST)).toBe(MAX_OPERATION_COST);
    expect(nextOperationCost(1, 0)).toBe(1);
    expect(nextOperationCost(MAX_OPERATION_COST, MAX_OPERATION_COST + 10)).toBe(MAX_OPERATION_COST);
  });
});
