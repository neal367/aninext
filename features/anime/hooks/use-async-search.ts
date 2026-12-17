"use client";

import { startTransition, useCallback, useEffect, useRef, useState } from "react";

export type AsyncSearchStatus = "idle" | "loading" | "ready" | "error";

export interface AsyncSearchOptions<T> {
  search: (query: string) => Promise<T>;
  /** Debounce before issuing the search request. */
  delay: number;
  /** Queries shorter than this (after trimming) stay idle. */
  minLength?: number;
  /** Keep this many recent successful results, keyed case-insensitively. */
  cacheSize?: number;
  /** Block retries for this long after a failure instead of hammering upstream. */
  cooldownMs?: number;
  /** Clear the previous result as soon as a new request starts (default true). */
  clearWhileLoading?: boolean;
}

export interface AsyncSearchController<T> {
  query: string;
  result: T | null;
  status: AsyncSearchStatus;
  setQuery: (next: string) => void;
  reset: () => void;
}

/**
 * Debounced, cancellable async search state.
 *
 * Shared by the command palette and the entity picker so the stale-response
 * guard, debounce timer cleanup, failure cooldown and bounded result cache live
 * in one place instead of being re-derived per surface. `result` always belongs
 * to the latest query: older responses that resolve late are dropped.
 */
export function useAsyncSearch<T>({
  search,
  delay,
  minLength = 1,
  cacheSize = 0,
  cooldownMs = 0,
  clearWhileLoading = true,
}: AsyncSearchOptions<T>): AsyncSearchController<T> {
  const [query, setQueryState] = useState("");
  const [result, setResult] = useState<T | null>(null);
  const [status, setStatus] = useState<AsyncSearchStatus>("idle");
  const requestIdRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cacheRef = useRef(new Map<string, T>());
  const cooldownUntilRef = useRef(0);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(
    () => () => {
      clearTimer();
      requestIdRef.current += 1;
    },
    [clearTimer],
  );

  const reset = useCallback(() => {
    clearTimer();
    requestIdRef.current += 1;
    setQueryState("");
    setResult(null);
    setStatus("idle");
  }, [clearTimer]);

  const setQuery = useCallback(
    (next: string) => {
      setQueryState(next);
      clearTimer();
      const requestId = ++requestIdRef.current;
      const trimmed = next.trim();

      if (trimmed.length < minLength) {
        setResult(null);
        setStatus("idle");
        return;
      }

      const cacheKey = trimmed.toLowerCase();
      if (cacheSize > 0 && cacheRef.current.has(cacheKey)) {
        // The query field stays urgent while the result swap runs in a
        // Transition, so surrounding ViewTransitions can crossfade it.
        startTransition(() => {
          setResult(cacheRef.current.get(cacheKey) as T);
          setStatus("ready");
        });
        return;
      }

      if (cooldownMs > 0 && Date.now() < cooldownUntilRef.current) {
        setResult(null);
        setStatus("error");
        return;
      }

      if (clearWhileLoading) setResult(null);
      setStatus("loading");
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        void (async () => {
          try {
            const value = await search(trimmed);
            if (requestIdRef.current !== requestId) return;
            cooldownUntilRef.current = 0;
            if (cacheSize > 0) {
              const cache = cacheRef.current;
              if (!cache.has(cacheKey) && cache.size >= cacheSize) {
                const oldest = cache.keys().next().value;
                if (oldest !== undefined) cache.delete(oldest);
              }
              cache.set(cacheKey, value);
            }
            startTransition(() => {
              setResult(value);
              setStatus("ready");
            });
          } catch {
            if (requestIdRef.current !== requestId) return;
            if (cooldownMs > 0) cooldownUntilRef.current = Date.now() + cooldownMs;
            startTransition(() => {
              setResult(null);
              setStatus("error");
            });
          }
        })();
      }, delay);
    },
    [cacheSize, clearTimer, clearWhileLoading, cooldownMs, delay, minLength, search],
  );

  return { query, result, status, setQuery, reset };
}
