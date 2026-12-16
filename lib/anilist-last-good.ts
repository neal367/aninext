/**
 * Small seam over a shared key/value cache for last-good AniList payloads.
 *
 * The cache SDK (Vercel Runtime Cache or a test double) hashes keys itself and
 * can fail independently of the origin. Every failure here is optional: a
 * missed write only loses the cross-instance fallback, and a missed read must
 * leave the original AniList error to the caller.
 */
export interface LastGoodCacheBackend {
  get(key: string): Promise<unknown | null>;
  set(key: string, value: unknown, options: { name: string; ttl: number }): Promise<void>;
}

export interface LastGoodStore {
  read(key: string): Promise<unknown | undefined>;
  remember(key: string, data: unknown): Promise<void>;
}

export const LAST_GOOD_CACHE_NAME = "anilist.last-good";

export function createLastGoodStore(
  backend: LastGoodCacheBackend | null,
  ttlSeconds: number,
): LastGoodStore {
  return {
    async read(key) {
      if (!backend) return undefined;
      try {
        const value = await backend.get(key);
        return value === null || value === undefined ? undefined : value;
      } catch {
        return undefined;
      }
    },

    async remember(key, data) {
      if (!backend) return;
      try {
        await backend.set(key, data, { name: LAST_GOOD_CACHE_NAME, ttl: ttlSeconds });
      } catch {
        // A shared write is best-effort; the live response still returns and
        // the process-local map still remembers it.
      }
    },
  };
}
