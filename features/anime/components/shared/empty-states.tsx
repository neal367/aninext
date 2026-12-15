import { CalendarIcon, FilterIcon, SearchIcon } from "lucide-react";

import { EmptyActionLink, EmptyState } from "./empty-state";

import type { Route } from "next";

function ClearLink({ href, label }: { href: Route<string>; label: string }) {
  return <EmptyActionLink href={href}>{label}</EmptyActionLink>;
}

export function EmptySearch({ clearHref }: { clearHref?: Route<string> | undefined }) {
  return (
    <EmptyState
      icon={SearchIcon}
      title="No results"
      description="Nothing matches — try a shorter name or fewer filters."
      action={clearHref ? <ClearLink href={clearHref} label="Clear search & filters" /> : undefined}
    />
  );
}

export function EmptyFilters({ clearHref }: { clearHref?: Route<string> | undefined }) {
  return (
    <EmptyState
      icon={FilterIcon}
      title="No results match these filters"
      description="Loosen one or two filters and the catalog opens back up."
      action={clearHref ? <ClearLink href={clearHref} label="Clear all filters" /> : undefined}
    />
  );
}

export function EmptyUpcoming() {
  return <EmptyState icon={CalendarIcon} title="No upcoming anime announced" />;
}
