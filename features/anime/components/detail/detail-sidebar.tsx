import { cn } from "@/lib/utils";

import type { ReactNode } from "react";

/**
 * Shared detail-page sidebar shell.
 *
 * Main detail sections are large editorial panels; the right rail stays a
 * quiet ruled column instead of stacking six more boxes. Off mobile the rail
 * hangs off a single hairline rule, and each section is separated by the same
 * rule with a compact serif heading so content is scannable without competing
 * with the primary column.
 */
export function DetailSidebar({ children }: { children: ReactNode }) {
  return (
    <aside className="min-w-0 border-t border-border-soft pt-6 lg:border-t-0 lg:border-l lg:pl-7 lg:pt-0">
      <div className="flex flex-col">{children}</div>
    </aside>
  );
}

export const detailSidebarSectionClass =
  "scroll-mt-36 border-t border-border-soft py-6 first:border-t-0 first:pt-0 last:pb-0";

export const detailSidebarActionClass =
  "inline-flex min-h-8 items-center font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring";

export function DetailSidebarSection({
  id,
  title,
  action,
  children,
  className,
}: {
  id?: string | undefined;
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <section
      {...(id ? { id, "aria-labelledby": id } : { "aria-label": title })}
      className={cn(detailSidebarSectionClass, className)}
    >
      <div className="mb-3.5 flex items-baseline justify-between gap-4">
        <h2
          id={id}
          className="font-serif text-[1.3rem] leading-tight tracking-[-0.02em] text-foreground"
        >
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
