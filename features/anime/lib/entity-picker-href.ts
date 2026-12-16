import type { Route } from "next";

/**
 * Link for one studio/character picker choice: keep the current query
 * (sort, season, filters) and replace only the entity catalog selector.
 */
export function entityPickerHref(
  pathname: string,
  search: string,
  kind: "studio" | "character",
  id: number,
): Route<string> {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  params.set(kind, String(id));
  params.delete(kind === "studio" ? "character" : "studio");
  return `${pathname}?${params.toString()}` as Route<string>;
}
