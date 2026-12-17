"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

// cmdk + dialog primitives are ~50 KB of the shell budget. Nothing renders them
// until the palette is actually opened, so keep them off the initial payload.
const SearchDialog = dynamic(() => import("./search-dialog").then((mod) => mod.SearchDialog), {
  ssr: false,
});

let paletteWarmed = false;

/**
 * Start fetching the palette chunk once, on visitor intent or after the page
 * is idle. Never on a fixed timer from page load: most visits never open the
 * palette and should not download ~42 KB gzip for it.
 */
function warmPalette(): void {
  if (paletteWarmed) return;
  paletteWarmed = true;
  void import("./search-dialog").catch(() => {
    // A failed chunk fetch must not become an unhandled rejection; allow the
    // next intent/shortcut to try loading the palette again.
    paletteWarmed = false;
  });
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
}

export function SearchCommand() {
  "use memo";
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let slashTimer: ReturnType<typeof setTimeout> | null = null;

    const down = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      const isPaletteShortcut = event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey);
      const isSlashShortcut =
        event.key === "/" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !isTypingTarget(event.target);
      if (!isPaletteShortcut && !isSlashShortcut) return;
      event.preventDefault();
      warmPalette();
      if (isSlashShortcut) {
        // Mount after this key event finishes dispatching so the "/" cannot be
        // typed into the input that autofocuses when the dialog opens.
        slashTimer = setTimeout(() => {
          slashTimer = null;
          setMounted(true);
          setOpen(true);
        }, 0);
        return;
      }
      setMounted(true);
      setOpen((current) => !current);
    };

    const customOpen = () => {
      warmPalette();
      setMounted(true);
      setOpen(true);
    };

    const warmOnIntent = (event: Event) => {
      if (event.target instanceof Element && event.target.closest("[data-search-trigger]")) {
        warmPalette();
      }
    };

    document.addEventListener("keydown", down);
    document.addEventListener("open-search", customOpen);
    document.addEventListener("pointerover", warmOnIntent, { passive: true });
    document.addEventListener("pointerdown", warmOnIntent, { passive: true });
    document.addEventListener("focusin", warmOnIntent);
    return () => {
      document.removeEventListener("keydown", down);
      document.removeEventListener("open-search", customOpen);
      document.removeEventListener("pointerover", warmOnIntent);
      document.removeEventListener("pointerdown", warmOnIntent);
      document.removeEventListener("focusin", warmOnIntent);
      if (slashTimer !== null) clearTimeout(slashTimer);
    };
  }, []);

  // Idle fallback so the first keyboard open is still warm when a visitor has
  // been reading the page without hovering the search trigger. requestIdleCallback
  // keeps it out of the critical path (with a 4s ceiling for slow/idle browsers).
  useEffect(() => {
    if (typeof window.requestIdleCallback === "function") {
      const idleId = window.requestIdleCallback(() => warmPalette(), { timeout: 4000 });
      return () => window.cancelIdleCallback(idleId);
    }
    const timer = window.setTimeout(warmPalette, 4000);
    return () => window.clearTimeout(timer);
  }, []);

  if (!mounted) return null;

  return <SearchDialog open={open} onOpenChange={setOpen} />;
}
