"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

function getSnapshot(): boolean {
  return true;
}

// During server rendering and the hydration pass the markup must match what
// the server emitted; only a client-only mount reads `true` immediately.
function getServerSnapshot(): boolean {
  return false;
}

/**
 * Whether the tree is past server rendering.
 *
 * Use to defer browser-only duplicate markup (such as marquee clones) until
 * after hydration while still rendering it synchronously in client-only
 * environments and tests.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
