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

/** Generous ceiling for streamed pages to grow tall enough for a saved offset. */
export const MAX_SCROLL_RESTORE_FRAMES = 900;

const SCROLL_INTENT_KEYS: ReadonlySet<string> = new Set([
  "ArrowDown",
  "ArrowUp",
  "PageDown",
  "PageUp",
  "Home",
  "End",
  " ",
]);

/**
 * Calls `onIntent` when the reader takes over the viewport (wheel, touch,
 * pointer or paging key). All restore paths use capture-phase passive
 * listeners so they observe the gesture before page scroll handlers can.
 */
export function bindScrollIntent(onIntent: () => void): () => void {
  const options: AddEventListenerOptions = { passive: true, capture: true };
  const onKeyDown = (event: KeyboardEvent) => {
    if (SCROLL_INTENT_KEYS.has(event.key)) onIntent();
  };
  for (const type of ["wheel", "touchstart", "touchmove", "pointerdown"]) {
    window.addEventListener(type, onIntent, options);
  }
  window.addEventListener("keydown", onKeyDown, true);
  return () => {
    for (const type of ["wheel", "touchstart", "touchmove", "pointerdown"]) {
      window.removeEventListener(type, onIntent, options);
    }
    window.removeEventListener("keydown", onKeyDown, true);
  };
}

export interface RestoreScrollOptions {
  /** Landing tolerance in pixels. */
  tolerance?: number;
  /** Give up after this many frames if the document never grows enough. */
  maxFrames?: number;
  /** Keep re-asserting the position for this long after landing (browse restore). */
  holdMs?: number;
  holdTickMs?: number;
  /** Bind scroll-intent cancellation (disable when the caller owns it). */
  listenForIntent?: boolean;
  /** Called exactly once when the restore stops for any reason. */
  onStop?: () => void;
}

export interface ScrollRestoreHandle {
  cancel: () => void;
}

/**
 * Restores a saved scroll offset once the (possibly streamed) document is tall
 * enough to hold it, retrying across animation frames and optionally holding
 * the position against the browser's own history restoration.
 *
 * One implementation for both the global back/forward restorer and the browse
 * collection replay — they previously duplicated the frame loop, hold timer
 * and intent-listener rules.
 */
export function restoreScrollPosition(
  target: number,
  {
    tolerance = 1,
    maxFrames = MAX_SCROLL_RESTORE_FRAMES,
    holdMs = 0,
    holdTickMs = 100,
    listenForIntent = true,
    onStop,
  }: RestoreScrollOptions = {},
): ScrollRestoreHandle {
  let raf = 0;
  let holdTimer: ReturnType<typeof setTimeout> | null = null;
  let unbindIntent: (() => void) | null = null;
  let frames = 0;
  let stopped = false;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (holdTimer !== null) clearTimeout(holdTimer);
    holdTimer = null;
    unbindIntent?.();
    unbindIntent = null;
    onStop?.();
  };

  const startHold = () => {
    if (holdMs <= 0) {
      stop();
      return;
    }
    const deadline = Date.now() + holdMs;
    const holdTick = () => {
      if (stopped) return;
      if (Math.abs(window.scrollY - target) > tolerance) scrollToInstant(target);
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        stop();
        return;
      }
      holdTimer = setTimeout(holdTick, Math.min(holdTickMs, remaining));
    };
    holdTimer = setTimeout(holdTick, Math.min(holdTickMs, holdMs));
  };

  const tick = () => {
    if (stopped) return;
    if (target <= 0) {
      scrollToInstant(0);
      startHold();
      return;
    }
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (maxScroll >= target - tolerance) {
      scrollToInstant(target);
      if (Math.abs(window.scrollY - target) <= tolerance) {
        startHold();
        return;
      }
    }
    if (frames >= maxFrames) {
      stop();
      return;
    }
    frames += 1;
    raf = requestAnimationFrame(tick);
  };

  if (listenForIntent) unbindIntent = bindScrollIntent(stop);
  tick();
  return { cancel: stop };
}
