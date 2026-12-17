import { useEffect, useLayoutEffect } from "react";

/**
 * `useLayoutEffect` in the browser, `useEffect` during SSR.
 *
 * Reading layout (scroll offsets, active tab position, sticky-bar visibility)
 * in a layout effect lands before the first paint, so hydrated chrome does not
 * paint in one place and jump to another a frame later. The server bundle has
 * no layout to read and would otherwise warn about `useLayoutEffect` on SSR;
 * module evaluation happens separately per environment, so the alias is safe.
 */
export const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;
