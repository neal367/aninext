"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useDebouncedCallback } from "./use-debounced-callback";

export interface SearchInputController {
  value: string;
  onChange: (nextValue: string) => void;
  onClear: () => void;
  onSubmit: () => void;
  onFocus: () => void;
  onBlur: () => void;
  /** Drop remembered in-flight commits (e.g. after a full route change). */
  resetIssued: () => void;
}

/**
 * Local draft state for an input that commits a trimmed query to the URL.
 *
 * Owns the race between the visitor's text and the committed URL value:
 * the field keeps its own text while focused or while a debounced edit is in
 * flight, older commits landing out of order are ignored, and the field syncs
 * back to the URL once the latest commit arrives or the input blurs. The
 * browse SearchBar and the global SearchForm share this contract instead of
 * maintaining two copies of the refs and effects.
 */
export function useSearchInput({
  committed,
  commit,
  delay,
}: {
  committed: string;
  commit: (query: string) => void;
  delay: number;
}): SearchInputController {
  const [value, setValue] = useState(committed);
  const focusedRef = useRef(false);
  const pendingRef = useRef(false);
  const requestedRef = useRef(committed);
  const issuedRef = useRef(new Set<string>());

  const requestCommit = useCallback(
    (raw: string) => {
      const nextQuery = raw.trim();
      requestedRef.current = nextQuery;
      if (nextQuery === committed) {
        pendingRef.current = false;
        issuedRef.current.clear();
        return;
      }
      issuedRef.current.add(nextQuery);
      pendingRef.current = true;
      commit(nextQuery);
    },
    [committed, commit],
  );

  const debounced = useDebouncedCallback(requestCommit, delay);

  useEffect(() => {
    const wasPending = pendingRef.current;
    if (wasPending && committed !== requestedRef.current && issuedRef.current.has(committed)) {
      // An older edit from this burst landed; keep the newer pending text.
      issuedRef.current.delete(committed);
      return;
    }
    const isOwnLatest = wasPending && committed === requestedRef.current;
    if (wasPending && !isOwnLatest) {
      // A navigation from outside this input's edit burst changed the URL;
      // cancel the queued debounce so it cannot overwrite that navigation.
      debounced.cancel();
      requestedRef.current = committed;
    }
    pendingRef.current = false;
    issuedRef.current.clear();
    if (!isOwnLatest || !focusedRef.current) setValue(committed);
  }, [committed, debounced]);

  const onChange = useCallback(
    (nextValue: string) => {
      setValue(nextValue);
      pendingRef.current = true;
      requestedRef.current = nextValue.trim();
      debounced.run(nextValue);
    },
    [debounced],
  );

  const onFocus = useCallback(() => {
    focusedRef.current = true;
  }, []);

  const onBlur = useCallback(() => {
    focusedRef.current = false;
    debounced.flush();
    // Normalize to the trimmed value just submitted. A trailing space that
    // trims to the already-committed query commits nothing, so without this
    // the raw text would stay visible indefinitely.
    setValue(requestedRef.current);
  }, [debounced]);

  const onSubmit = useCallback(() => {
    debounced.cancel();
    pendingRef.current = false;
    requestCommit(value);
  }, [debounced, requestCommit, value]);

  const onClear = useCallback(() => {
    setValue("");
    debounced.cancel();
    pendingRef.current = false;
    issuedRef.current.clear();
    requestedRef.current = "";
    requestCommit("");
  }, [debounced, requestCommit]);

  const resetIssued = useCallback(() => {
    issuedRef.current.clear();
  }, []);

  return { value, onChange, onClear, onSubmit, onFocus, onBlur, resetIssued };
}
