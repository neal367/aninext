/**
 * Sticky in-page section navigation for long detail pages. Plain anchors —
 * no scroll-spy JS: the sections are few, labelled, and the sticky depth
 * (header + this bar) is compensated by `scroll-mt` on each section.
 */
export function DetailAnchorNav({ items }: { items: readonly { id: string; label: string }[] }) {
  if (items.length < 2) return null;

  return (
    <nav
      aria-label="On this page"
      className="header-offset sticky top-14 z-30 -mx-4 border-b border-border-soft bg-background/85 backdrop-blur-2xl sm:-mx-7 lg:-mx-10"
    >
      <div className="no-scrollbar mx-auto flex max-w-[1760px] gap-1 overflow-x-auto px-4 py-2 sm:px-7 lg:px-10">
        {items.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            className="inline-flex min-h-9 shrink-0 items-center rounded-[2px] px-2.5 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:bg-surface-1 hover:text-foreground focus-ring"
          >
            {item.label}
          </a>
        ))}
      </div>
    </nav>
  );
}
