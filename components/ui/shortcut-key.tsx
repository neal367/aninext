"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * Renders the command-palette shortcut in the visitor's platform notation.
 * The server render uses the Windows/Linux label so SSR and the first client
 * pass agree; macOS corrects it on mount.
 */
export function ShortcutKey({ className }: { className?: string | undefined }) {
  const [isMac, setIsMac] = useState(false);

  useEffect(() => {
    const platform = navigator.platform || navigator.userAgent;
    setIsMac(/Mac|iPhone|iPad|iPod/i.test(platform));
  }, []);

  return (
    <kbd className={cn("font-mono text-[0.75rem] tracking-[0.12em]", className)}>
      {isMac ? "⌘K" : "Ctrl K"}
    </kbd>
  );
}
