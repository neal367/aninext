import { cn } from "@/lib/utils";

/**
 * Renders the command-palette shortcut in the visitor's platform notation.
 *
 * Both labels are present and CSS picks one from the `data-platform` attribute
 * the inline head script sets before first paint — no post-hydration state
 * update, so the keycap never swaps `Ctrl K` for `⌘K` after the page appears.
 */
export function ShortcutKey({ className }: { className?: string | undefined }) {
  return (
    <kbd className={cn("font-mono text-[0.75rem] tracking-[0.12em]", className)}>
      <span className="shortcut-mac">⌘K</span>
      <span className="shortcut-other">Ctrl K</span>
    </kbd>
  );
}
