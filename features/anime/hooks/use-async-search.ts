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
  /**
   * Namespace for cached results. Cached values that embed caller URL state
   * (e.g. server-rendered links) must change scope when that state changes.
   */
  cacheScope?: string | undefined;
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
  cacheScope = "",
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
  const searchRef = useRef(search);
  searchRef.current = search;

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

      const cacheKey = `${cacheScope}\u0000${trimmed.toLowerCase()}`;
      if (cacheSize > 0 && cacheRef.current.has(cacheKey)) {
        const cached = cacheRef.current.get(cacheKey) as T;
        // The query field stays urgent while the result swap runs in a
        // Transition, so surrounding ViewTransitions can crossfade it. The
        // request-id guard inside the updater keeps a superseded transition
        // from committing stale state after a newer query or reset.
        startTransition(() => {
          setResult((current) => (requestIdRef.current === requestId ? cached : current));
          setStatus((current) => (requestIdRef.current === requestId ? "ready" : current));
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
            const value = await searchRef.current(trimmed);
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
              setResult((current) => (requestIdRef.current === requestId ? value : current));
              setStatus((current) => (requestIdRef.current === requestId ? "ready" : current));
            });
          } catch {
            if (requestIdRef.current !== requestId) return;
            if (cooldownMs > 0) cooldownUntilRef.current = Date.now() + cooldownMs;
            startTransition(() => {
              setResult((current) => (requestIdRef.current === requestId ? null : current));
              setStatus((current) => (requestIdRef.current === requestId ? "error" : current));
            });
          }
        })();
      }, delay);
    },
    [cacheScope, cacheSize, clearTimer, clearWhileLoading, cooldownMs, delay, minLength],
  );

  return { query, result, status, setQuery, reset };
}
