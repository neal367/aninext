/**
 * Per-tab scroll positions for browser back/forward restoration.
 *
 * ClientBootstrap takes history.scrollRestoration away from the browser (it
 * races the browse-collection restore), so the app has to remember where the
 * reader left each route itself. Positions live in sessionStorage keyed by
 * path + query because a tab can hold several history entries, and private
 * modes or corrupt JSON must never break navigation.
 */

const SCROLL_STATE_PREFIX = "aninext:scroll:";

/** Most routes a tab can revisit before the oldest scroll entries are trimmed. */
export const MAX_SCROLL_ENTRIES = 40;

interface ScrollEntry {
  y?: unknown;
  t?: unknown;
}

export function scrollPositionKey(location: { pathname: string; search: string }): string {
  return `${location.pathname}${location.search}`;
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
  const root = document.documentElement;
  const previous = root.style.scrollBehavior;
  root.style.scrollBehavior = "auto";
  window.scrollTo(0, Math.max(0, top));
  root.style.scrollBehavior = previous;
}
