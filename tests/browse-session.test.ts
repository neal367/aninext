import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import {
  browseStateKey,
  MAX_RESTORE_PAGES,
  pruneBrowseState,
  readBrowseState,
  readRestoreTarget,
  writeBrowseState,
} from "@/features/anime/lib/browse-session";

/**
 * Browse restore is the most regression-prone client logic in the app (it has
 * been repaired more than once), and every failure mode lives in this module:
 * corrupt entries, a capped depth, unbounded growth, storage that throws.
 * A fake Storage exercises all of them without a DOM.
 */

class MemoryStorage implements Storage {
  private entries = new Map<string, string>();

  get length(): number {
    return this.entries.size;
  }

  clear(): void {
    this.entries.clear();
  }

  getItem(key: string): string | null {
    return this.entries.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.entries.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.entries.delete(key);
  }

  setItem(key: string, value: string): void {
    this.entries.set(key, String(value));
  }
}

/** Storage as it behaves in private modes: every access throws. */
const throwingStorage = new Proxy({} as Storage, {
  get: () => () => {
    throw new Error("storage disabled");
  },
});

const originalStorage = globalThis.sessionStorage;

function install(storage: Storage) {
  Object.defineProperty(globalThis, "sessionStorage", { value: storage, configurable: true });
}

beforeEach(() => install(new MemoryStorage()));

afterEach(() => {
  if (originalStorage === undefined) {
    // Bun has no sessionStorage by default; leave the global as it was.
    delete (globalThis as { sessionStorage?: Storage }).sessionStorage;
  } else {
    install(originalStorage);
  }
});

describe("browseStateKey", () => {
  test("namespaces by collection and filter hash", () => {
    expect(browseStateKey("trending", "genre=Action")).toBe("aninext:browse:trending:genre=Action");
    expect(browseStateKey("top100", "")).toBe("aninext:browse:top100:");
  });
});

describe("readBrowseState / writeBrowseState", () => {
  const key = browseStateKey("trending", "");

  test("round-trips and merges patches instead of replacing them", () => {
    writeBrowseState(key, { n: 3 });
    writeBrowseState(key, { y: 1200 });

    const state = readBrowseState(key);
    expect(state.n).toBe(3);
    expect(state.y).toBe(1200);
    expect(typeof state.t).toBe("number");
  });

  test("missing key reads as empty", () => {
    expect(readBrowseState(browseStateKey("popular", "x=1"))).toEqual({});
  });

  test("corrupt JSON reads as empty instead of throwing", () => {
    sessionStorage.setItem(key, "{not json");
    expect(readBrowseState(key)).toEqual({});
  });

  test("non-object JSON reads as empty", () => {
    sessionStorage.setItem(key, "42");
    expect(readBrowseState(key)).toEqual({});
  });

  test("a throwing storage never takes the grid down", () => {
    install(throwingStorage);
    expect(() => writeBrowseState(key, { n: 2 })).not.toThrow();
    expect(readBrowseState(key)).toEqual({});
  });
});

describe("readRestoreTarget", () => {
  const key = browseStateKey("trending", "");

  test("returns the saved depth and scroll offset", () => {
    writeBrowseState(key, { n: 3, y: 7936 });
    expect(readRestoreTarget(key)).toEqual({ pages: 3, scrollY: 7936 });
  });

  test("page one is not a restore target", () => {
    writeBrowseState(key, { n: 1 });
    expect(readRestoreTarget(key).pages).toBeNull();
  });

  test("fractional depth floors and a corrupt depth caps at the limit", () => {
    writeBrowseState(key, { n: 2.9 });
    expect(readRestoreTarget(key).pages).toBe(2);

    writeBrowseState(key, { n: 9999 });
    expect(readRestoreTarget(key).pages).toBe(MAX_RESTORE_PAGES);
  });

  test("non-numeric fields fall back safely", () => {
    sessionStorage.setItem(key, JSON.stringify({ n: "3", y: "far" }));
    expect(readRestoreTarget(key)).toEqual({ pages: null, scrollY: 0 });
  });
});

describe("pruneBrowseState", () => {
  test("keeps the newest entries and the entry being used", () => {
    const keys = Array.from({ length: 15 }, (_, i) => browseStateKey("trending", `p=${i}`));
    for (const [i, key] of keys.entries()) {
      sessionStorage.setItem(key, JSON.stringify({ n: 2, t: i }));
    }
    const keep = keys[0];
    if (!keep) throw new Error("expected a browse-state key");

    pruneBrowseState(keep);

    const remaining = keys.filter((key) => sessionStorage.getItem(key) !== null);
    // 12 is the cap; `keep` survives even though it is the oldest.
    expect(remaining).toHaveLength(12);
    expect(remaining).toContain(keep);
    expect(remaining).not.toContain(keys[1]);
  });

  test("leaves foreign keys alone", () => {
    sessionStorage.setItem("unrelated", "value");
    for (let i = 0; i < 20; i++) {
      sessionStorage.setItem(browseStateKey("trending", `p=${i}`), JSON.stringify({ t: i }));
    }

    pruneBrowseState(browseStateKey("trending", "p=19"));

    expect(sessionStorage.getItem("unrelated")).toBe("value");
  });

  test("a throwing storage is swallowed", () => {
    install(throwingStorage);
    expect(() => pruneBrowseState("aninext:browse:trending:")).not.toThrow();
  });
});
