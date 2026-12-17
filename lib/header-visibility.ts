/**
 * Scroll-direction visibility for the sticky site header.
 *
 * The header slides away once the reader scrolls down past the threshold so
 * content owns the viewport, and returns immediately on any upward scroll or
 * near the top. A small delta ignores trackpad jitter.
 */

export type HeaderVisibility = "visible" | "hidden";

export const HEADER_HIDE_AFTER_PX = 96;
export const HEADER_SHOW_NEAR_TOP_PX = 24;
export const HEADER_DIRECTION_DELTA = 6;

export function nextHeaderVisibility(
  current: HeaderVisibility,
  lastY: number,
  y: number,
): HeaderVisibility {
  if (y <= HEADER_SHOW_NEAR_TOP_PX) return "visible";
  if (current === "visible" && y > HEADER_HIDE_AFTER_PX && y > lastY + HEADER_DIRECTION_DELTA) {
    return "hidden";
  }
  if (current === "hidden" && y < lastY - HEADER_DIRECTION_DELTA) return "visible";
  if (current === "hidden" && y <= HEADER_HIDE_AFTER_PX) return "visible";
  return current;
}
