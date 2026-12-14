import { CalendarIcon, FilterIcon, SearchIcon } from "lucide-react";

import { EmptyState } from "./empty-state";

export function EmptySearch() {
  return <EmptyState icon={SearchIcon} title="No results" />;
}

export function EmptyFilters() {
  return <EmptyState icon={FilterIcon} title="No results match these filters" />;
}

export function EmptyUpcoming() {
  return <EmptyState icon={CalendarIcon} title="No upcoming anime announced" />;
}
