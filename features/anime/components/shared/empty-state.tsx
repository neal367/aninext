import Link from "next/link";

import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

import type { Route } from "next";
import type { ComponentType, ReactNode } from "react";

/** Bordered text action shared by empty states (clear filters, try another tab). */
export function EmptyActionLink({ href, children }: { href: Route<string>; children: ReactNode }) {
  "use memo";
  return (
    <Link
      href={href}
      className="inline-flex min-h-10 items-center justify-center rounded-[2px] border border-border-soft px-4 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:border-signal/60 hover:text-signal focus-ring"
    >
      {children}
    </Link>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
  /** Single-line left-aligned state for narrow detail sidebars. */
  compact?: boolean;
}) {
  "use memo";
  if (compact) {
    return (
      <p className="flex items-center gap-2 font-mono text-[0.75rem] uppercase tracking-[0.1em] text-muted-foreground">
        <span aria-hidden="true" className="shrink-0">
          <Icon className="size-3.5" />
        </span>
        {title}
      </p>
    );
  }

  return (
    <Empty className="rounded-[2px] bg-surface-1/40 py-10">
      <EmptyHeader>
        <EmptyMedia variant="icon" className="rounded-[2px] bg-transparent text-muted-foreground">
          <Icon className="size-4" />
        </EmptyMedia>
        <EmptyTitle className="font-serif text-lg font-normal">{title}</EmptyTitle>
      </EmptyHeader>
      {(description || action) && (
        <EmptyContent>
          {description && <EmptyDescription>{description}</EmptyDescription>}
          {action}
        </EmptyContent>
      )}
    </Empty>
  );
}
