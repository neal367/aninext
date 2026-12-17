/**
 * Marks macOS before the first paint so platform-specific labels (the command
 * palette's ⌘K vs Ctrl K) are chosen by CSS instead of a post-hydration React
 * state swap. Injected inline in app/layout.tsx `<head>`; the CSP allows
 * inline scripts and the attribute is pure presentation.
 */
export const PLATFORM_LABEL_SCRIPT = `(function () {
  try {
    var platform = navigator.platform || navigator.userAgent || "";
    if (/Mac|iPhone|iPad|iPod/i.test(platform)) {
      document.documentElement.dataset.platform = "mac";
    }
  } catch (error) {}
})();`;
