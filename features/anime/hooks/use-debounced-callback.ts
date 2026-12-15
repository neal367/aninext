"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";

export interface DebouncedCallback<Args extends unknown[]> {
  run: (...args: Args) => void;
  cancel: () => void;
  flush: () => void;
}

/**
 * Debounce a callback with explicit `run` / `cancel` / `flush` methods.
 *
 * This replaced `use-debounce`, which was the only reason that package sat in
 * every browse route's first load. A ref holds the latest callback so a timer
 * never fires with a stale closure, without making the callback a dependency.
 * Returning methods instead of mutating a function object keeps the hook pure
 * under the Rules of React and stable for effect dependencies.
 */
export function useDebouncedCallback<Args extends unknown[]>(
  callback: (...args: Args) => void,
  delay: number,
): DebouncedCallback<Args> {
  const callbackRef = useRef(callback);
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<Args | null>(null);

  const cancel = useCallback(() => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    pending.current = null;
  }, []);

  const flush = useCallback(() => {
    const args = pending.current;
    if (timer.current === null || args === null) {
      cancel();
      return;
    }
    clearTimeout(timer.current);
    timer.current = null;
    pending.current = null;
    callbackRef.current(...args);
  }, [cancel]);

  const run = useCallback(
    (...args: Args) => {
      pending.current = args;
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        timer.current = null;
        pending.current = null;
        callbackRef.current(...args);
      }, delay);
    },
    [delay],
  );

  // Drop the timer on unmount; a pending router.replace after leaving the route
  // would otherwise fire with the old search value.
  useEffect(() => cancel, [cancel]);

  return useMemo(() => ({ run, cancel, flush }), [run, cancel, flush]);
}
