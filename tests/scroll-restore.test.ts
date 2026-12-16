import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import {
  attachScrollEntryId,
  MAX_SCROLL_ENTRIES,
  pruneScrollPositions,
  readScrollEntryId,
  readScrollPosition,
  resolveNavigationScrollAction,
  scrollEntryStorageKey,
  scrollPositionKey,
  shouldRestoreInitialScroll,
  writeScrollPosition,
} from "@/lib/scroll-restore";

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
    delete (globalThis as { sessionStorage?: Storage }).sessionStorage;
  } else {
    install(originalStorage);
  }
});

describe("scrollPositionKey", () => {
  test("keeps path and query so filtered collections are distinct", () => {
    expect(scrollPositionKey({ pathname: "/anime/trending", search: "?genre=Action" })).toBe(
      "/anime/trending?genre=Action",
    );
  });
});

describe("scroll entry state", () => {
  test("reads and attaches an entry id while preserving Next's history state", () => {
    const nextState = { __NA: true, tree: { segment: "/anime/21" } };
    const attached = attachScrollEntryId(nextState, "entry-1");
    expect(attached).toEqual({ ...nextState, __aninextScrollEntry: "entry-1" });
    expect(nextState).toEqual({ __NA: true, tree: { segment: "/anime/21" } });
    expect(readScrollEntryId(attached)).toBe("entry-1");
    expect(readScrollEntryId(nextState)).toBeNull();
    expect(readScrollEntryId(null)).toBeNull();
    expect(readScrollEntryId({ __aninextScrollEntry: "" })).toBeNull();
    expect(attachScrollEntryId(null, "entry-2")).toEqual({ __aninextScrollEntry: "entry-2" });
  });

  test("keys storage by entry id and falls back to path + query without one", () => {
    const location = { pathname: "/anime/21", search: "?tab=cast" };
    expect(scrollEntryStorageKey("entry-1", location)).toBe("entry:entry-1");
    expect(scrollEntryStorageKey(null, location)).toBe("/anime/21?tab=cast");
  });

  test("keeps separate offsets for two history entries with the same URL", () => {
    const location = { pathname: "/anime/trending", search: "" };
    writeScrollPosition(scrollEntryStorageKey("entry-old", location), 600);
    writeScrollPosition(scrollEntryStorageKey("entry-new", location), 1200);
    expect(readScrollPosition(scrollEntryStorageKey("entry-old", location))).toBe(600);
    expect(readScrollPosition(scrollEntryStorageKey("entry-new", location))).toBe(1200);
  });
});

describe("resolveNavigationScrollAction", () => {
  test("restores a history pop instead of treating it as a new route", () => {
    expect(
      resolveNavigationScrollAction({
        isPop: true,
        previousPathname: "/activity",
        nextPathname: "/anime/trending",
      }),
    ).toBe("restore");
  });

  test("starts at the top for a new pathname and keeps the viewport for query changes", () => {
    expect(
      resolveNavigationScrollAction({
        isPop: false,
        previousPathname: "/anime/trending",
        nextPathname: "/anime/21",
      }),
    ).toBe("top");
    expect(
      resolveNavigationScrollAction({
        isPop: false,
        previousPathname: "/anime/trending",
        nextPathname: "/anime/trending",
      }),
    ).toBe("keep");
  });
});

describe("shouldRestoreInitialScroll", () => {
  test("restores only reloads and full back/forward loads", () => {
    expect(shouldRestoreInitialScroll("reload")).toBe(true);
    expect(shouldRestoreInitialScroll("back_forward")).toBe(true);
    expect(shouldRestoreInitialScroll("navigate")).toBe(false);
    expect(shouldRestoreInitialScroll(undefined)).toBe(false);
  });
});

describe("readScrollPosition / writeScrollPosition", () => {
  test("round-trips a rounded, non-negative offset", () => {
    writeScrollPosition("/anime/21", 640.6);
    expect(readScrollPosition("/anime/21")).toBe(641);
    writeScrollPosition("/anime/21", -40);
    expect(readScrollPosition("/anime/21")).toBe(0);
  });

  test("ignores corrupt and non-numeric entries", () => {
    sessionStorage.setItem("aninext:scroll:/broken", "{not json");
    sessionStorage.setItem("aninext:scroll:/string", JSON.stringify({ y: "900" }));
    expect(readScrollPosition("/broken")).toBe(0);
    expect(readScrollPosition("/string")).toBe(0);
    expect(readScrollPosition("/missing")).toBe(0);
  });

  test("survives storage that throws", () => {
    install(throwingStorage);
    expect(() => writeScrollPosition("/anime/21", 200)).not.toThrow();
    expect(readScrollPosition("/anime/21")).toBe(0);
    expect(() => pruneScrollPositions("/anime/21")).not.toThrow();
  });
});

describe("pruneScrollPositions", () => {
  test("caps the stored routes while keeping the newest", () => {
    const realNow = Date.now;
    let tick = 0;
    Date.now = () => {
      tick += 1;
      return tick;
    };
    try {
      for (let index = 0; index < MAX_SCROLL_ENTRIES + 5; index += 1) {
        writeScrollPosition(`/route-${index}`, (index + 1) * 100);
      }
      const storedKeys = Array.from(
        { length: sessionStorage.length },
        (_, index) => sessionStorage.key(index) ?? "",
      );
      expect(storedKeys.length).toBe(MAX_SCROLL_ENTRIES);
      expect(readScrollPosition(`/route-${MAX_SCROLL_ENTRIES + 4}`)).toBe(
        (MAX_SCROLL_ENTRIES + 5) * 100,
      );
      expect(readScrollPosition("/route-0")).toBe(0);
    } finally {
      Date.now = realNow;
    }
  });
});
