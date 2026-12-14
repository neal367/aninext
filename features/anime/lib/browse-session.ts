/**
 * Persisted browse position.
 *
 * An infinite-scroll collection is fully client-side state once you scroll, so
 * opening a detail page and coming back would otherwise start at page one.
 * Depth and scroll offset are kept in sessionStorage, keyed by collection plus
 * filter hash, and pruned least-recently-touched-first.
 *
 * Extracted from the paginator so the component describes behaviour and this
 * module owns storage, parsing and its failure modes — sessionStorage throws in
 * private modes, and a corrupt entry must never take the grid down with it.
 */

const BROWSE_STATE_PREFIX = "aninext:browse:";

/** Most collections a visitor touches in one session, kept newest-first. */
const MAX_BROWSE_ENTRIES = 12;

/** A depth beyond this is treated as corrupt rather than replayed. */
export const MAX_RESTORE_PAGES = 25;

interface BrowseState {
  /** Loaded page count. */
  n?: unknown;
  /** Scroll offset in pixels. */
  y?: unknown;
  /** Last touch, for pruning. */
  t?: unknown;
}

export function browseStateKey(collection: string, filterHash: string): string {
  return `${BROWSE_STATE_PREFIX}${collection}:${filterHash}`;
}

export function readBrowseState(key: string): BrowseState {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null) return parsed;
    return {};
  } catch {
    return {};
  }
}

export function writeBrowseState(key: string, patch: { n?: number; y?: number }): void {
  try {
    sessionStorage.setItem(
      key,
      JSON.stringify({ ...readBrowseState(key), ...patch, t: Date.now() }),
    );
  } catch {
    // storage unavailable — restore just stays off
  }
}

/**
 * Keeps the persisted map bounded.
 *
 * One entry is written per collection+filters combination, so a long session
 * used to accumulate them forever — but they cannot simply be dropped on
 * unmount either: restoring depth and scroll after opening a card and coming
 * back is the whole point. Trim the least recently touched keys instead.
 */
export function pruneBrowseState(keepKey: string): void {
  try {
    const entries: Array<{ key: string; touched: number }> = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (!key?.startsWith(BROWSE_STATE_PREFIX) || key === keepKey) continue;
      const touched = readBrowseState(key).t;
      entries.push({ key, touched: typeof touched === "number" ? touched : 0 });
    }
    if (entries.length < MAX_BROWSE_ENTRIES) return;
    entries.sort((left, right) => left.touched - right.touched);
    for (const entry of entries.slice(0, entries.length - MAX_BROWSE_ENTRIES + 1)) {
      sessionStorage.removeItem(entry.key);
    }
  } catch {
    // storage unavailable — nothing was persisted
  }
}

/**
 * Read the saved position for a key, capped so a corrupt entry cannot trigger a
 * refresh storm against an already-degraded API.
 */
export function readRestoreTarget(key: string): { pages: number | null; scrollY: number } {
  const saved = readBrowseState(key);
  return {
    pages:
      typeof saved.n === "number" && saved.n > 1
        ? Math.min(Math.floor(saved.n), MAX_RESTORE_PAGES)
        : null,
    scrollY: typeof saved.y === "number" ? saved.y : 0,
  };
}
