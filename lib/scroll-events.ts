type ScrollListener = () => void;

const listeners = new Set<ScrollListener>();
let frame = 0;

function flush() {
  frame = 0;
  for (const listener of [...listeners]) listener();
}

function schedule() {
  if (frame) return;
  frame = window.requestAnimationFrame(flush);
}

/**
 * One shared, rAF-throttled window scroll subscription for the whole app.
 *
 * Header visibility, scroll-to-top, browse-grid persistence and navigation
 * restoration all need scroll positions; sharing one passive listener and one
 * animation frame avoids four independent handlers doing the same scheduling.
 */
export function subscribeWindowScroll(listener: ScrollListener): () => void {
  if (listeners.size === 0) {
    window.addEventListener("scroll", schedule, { passive: true });
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("scroll", schedule);
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
    }
  };
}
