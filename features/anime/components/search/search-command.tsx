"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

// cmdk + dialog primitives are ~50 KB of the shell budget. Nothing renders them
// until the palette is actually opened, so keep them off the initial payload.
const SearchDialog = dynamic(() => import("./search-dialog").then((mod) => mod.SearchDialog), {
  ssr: false,
});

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
      setMounted(true);
      setOpen(true);
    };

    document.addEventListener("keydown", down);
    document.addEventListener("open-search", customOpen);
    return () => {
      document.removeEventListener("keydown", down);
      document.removeEventListener("open-search", customOpen);
      if (slashTimer !== null) clearTimeout(slashTimer);
    };
  }, []);

  if (!mounted) return null;

  return <SearchDialog open={open} onOpenChange={setOpen} />;
}
