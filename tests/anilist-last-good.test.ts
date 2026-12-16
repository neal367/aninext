import { describe, expect, test } from "bun:test";

import {
  LAST_GOOD_CACHE_NAME,
  createLastGoodStore,
  type LastGoodCacheBackend,
} from "@/lib/anilist-last-good";

function backend(overrides: Partial<LastGoodCacheBackend> = {}): LastGoodCacheBackend {
  return {
    get: async () => null,
    set: async () => {},
    ...overrides,
  };
}

describe("createLastGoodStore", () => {
  test("is a no-op when no shared backend is configured", async () => {
    const store = createLastGoodStore(null, 86_400);

    await store.remember("key", { media: 21 });
    expect(await store.read("key")).toBeUndefined();
  });

  test("writes with the configured ttl and name, and reads values back", async () => {
    const writes: { key: string; value: unknown; options: unknown }[] = [];
    let stored: unknown = null;
    const store = createLastGoodStore(
      backend({
        set: async (key, value, options) => {
          writes.push({ key, value, options });
          stored = value;
        },
        get: async () => stored,
      }),
      86_400,
    );

    await store.remember("raw-key", { media: { id: 21 } });
    expect(writes).toEqual([
      {
        key: "raw-key",
        value: { media: { id: 21 } },
        options: { name: LAST_GOOD_CACHE_NAME, ttl: 86_400 },
      },
    ]);
    expect(await store.read("raw-key")).toEqual({ media: { id: 21 } });
  });

  test("treats null, undefined, and backend failures as a cache miss", async () => {
    const store = createLastGoodStore(
      backend({
        get: async () => {
          throw new Error("runtime cache down");
        },
        set: async () => {
          throw new Error("runtime cache down");
        },
      }),
      86_400,
    );

    expect(store.remember("key", { data: 1 })).resolves.toBeUndefined();
    expect(store.read("key")).resolves.toBeUndefined();
    expect(
      await createLastGoodStore(backend({ get: async () => null }), 1).read("key"),
    ).toBeUndefined();
  });
});
