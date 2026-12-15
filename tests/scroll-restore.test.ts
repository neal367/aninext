import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import {
  MAX_SCROLL_ENTRIES,
  pruneScrollPositions,
  readScrollPosition,
  scrollPositionKey,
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
