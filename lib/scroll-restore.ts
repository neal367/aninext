/**
 * Per-tab scroll positions for browser back/forward restoration.
 *
 * ScrollRestoration takes history.scrollRestoration away from the browser (it
 * races the browse-collection restore), so the app has to remember where the
 * reader left each route itself. Positions live in sessionStorage keyed by
 * the browser history entry (with path + query as a fallback when an entry
 * cannot carry state), so revisiting the same URL in a new entry does not
 * overwrite an older entry's offset. Private modes or corrupt JSON must never
 * break navigation.
 */

const SCROLL_STATE_PREFIX = "aninext:scroll:";

/** Most routes a tab can revisit before the oldest scroll entries are trimmed. */
export const MAX_SCROLL_ENTRIES = 40;

/** Extra history.state field the scroll restorer owns. */
export const SCROLL_ENTRY_STATE_KEY = "__aninextScrollEntry";

export type NavigationScrollAction = "restore" | "top" | "keep";

/**
 * What a completed route transition should do with the viewport.
 *
 * Keeping this decision separate from the timer that calls it makes the
 * push-versus-history-back rule testable without a browser.
 */
export function resolveNavigationScrollAction(input: {
  isPop: boolean;
  previousPathname: string | null;
  nextPathname: string;
}): NavigationScrollAction {
  if (input.isPop) return "restore";
  if (input.previousPathname !== null && input.previousPathname !== input.nextPathname) {
    return "top";
  }
  return "keep";
}

/** Only a reload or a full back/forward load has no app-side transition to restore it. */
export function shouldRestoreInitialScroll(navigationType: string | undefined): boolean {
  return navigationType === "reload" || navigationType === "back_forward";
}

interface ScrollEntry {
  y?: unknown;
  t?: unknown;
}

export function scrollPositionKey(location: { pathname: string; search: string }): string {
  return `${location.pathname}${location.search}`;
}

export function readScrollEntryId(state: unknown): string | null {
  if (typeof state !== "object" || state === null || Array.isArray(state)) return null;
  const id = (state as Record<string, unknown>)[SCROLL_ENTRY_STATE_KEY];
  return typeof id === "string" && id.length > 0 ? id : null;
}

export function attachScrollEntryId(state: unknown, id: string): Record<string, unknown> {
  const base =
    typeof state === "object" && state !== null && !Array.isArray(state)
      ? (state as Record<string, unknown>)
      : {};
  return { ...base, [SCROLL_ENTRY_STATE_KEY]: id };
}

export function scrollEntryStorageKey(
  entryId: string | null,
  location: { pathname: string; search: string },
): string {
  return entryId ? `entry:${entryId}` : scrollPositionKey(location);
}

function entryTimestamp(storageKey: string): number {
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return 0;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null) {
      const touched = (parsed as ScrollEntry).t;
      return typeof touched === "number" ? touched : 0;
    }
  } catch {
    // A corrupt entry sorts oldest.
  }
  return 0;
}

export function readScrollPosition(key: string): number {
  try {
    const raw = sessionStorage.getItem(SCROLL_STATE_PREFIX + key);
    if (!raw) return 0;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null) {
      const y = (parsed as ScrollEntry).y;
      if (typeof y === "number" && Number.isFinite(y) && y > 0) return Math.round(y);
    }
  } catch {
    // storage unavailable or corrupt — restore just stays off
  }
  return 0;
}

export function writeScrollPosition(key: string, y: number): void {
  try {
    const rounded = Number.isFinite(y) ? Math.max(0, Math.round(y)) : 0;
    sessionStorage.setItem(
      SCROLL_STATE_PREFIX + key,
      JSON.stringify({ y: rounded, t: Date.now() }),
    );
    pruneScrollPositions(key);
  } catch {
    // storage unavailable — nothing was remembered
  }
}

/**
 * Keeps the persisted map bounded.
 *
 * A long session can touch dozens of routes; entries are kept newest-first
 * by last save and the current key is never trimmed.
 */
export function pruneScrollPositions(keepKey: string): void {
  try {
    const keep = SCROLL_STATE_PREFIX + keepKey;
    const entries: { key: string; touched: number }[] = [];
    for (let index = 0; index < sessionStorage.length; index += 1) {
      const storageKey = sessionStorage.key(index);
      if (!storageKey?.startsWith(SCROLL_STATE_PREFIX) || storageKey === keep) continue;
      entries.push({ key: storageKey, touched: entryTimestamp(storageKey) });
    }
    if (entries.length < MAX_SCROLL_ENTRIES) return;
    entries.sort((left, right) => left.touched - right.touched);
    for (const entry of entries.slice(0, entries.length - MAX_SCROLL_ENTRIES + 1)) {
      sessionStorage.removeItem(entry.key);
    }
  } catch {
    // storage unavailable — nothing to prune
  }
}

/** Jump without the document smooth-scroll CSS, so restoration lands in one frame. */
export function scrollToInstant(top: number): void {
  // `behavior: "instant"` beats the html scroll-behavior: smooth rule without
  // mutating the root style (whose immediate rollback can race style recalc).
  window.scrollTo({ top: Math.max(0, top), left: 0, behavior: "instant" });
}
