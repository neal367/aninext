/**
 * A pending search string shared by every URL-writing filter control.
 *
 * `router.replace()` is asynchronous. Reading `window.location.search` on the
 * next click therefore loses any change the router has not committed yet. This
 * module holds the last requested query until the committed URL catches up, so
 * two quick filter changes merge instead of overwriting each other.
 *
 * It is intentionally tiny and framework-free so SearchBar, the filter sidebar,
 * the mobile drawer and the active-filter chips all mutate the same value.
 */
let pendingSearch: string | null = null;
// The buffer belongs to the route that queued it. A component that streams in
// on the same route must see it; a route change must never carry it over.
let pendingPathname: string | null = null;
// Queries this module has actually sent to the router. An older entry in the
// chain can commit after a newer edit is queued; it must not clear the newer
// pending value. A commit from any other navigation must clear all of it.
const requested = new Set<string>();

function currentPathname(): string | null {
  return typeof window === "undefined" ? null : window.location.pathname;
}

function matchesCurrentRoute(): boolean {
  const pathname = currentPathname();
  return pathname === null || pendingPathname === null || pendingPathname === pathname;
}

/** The query string a new edit should start from. */
export function currentSearch(): string {
  const pathname = currentPathname();
  if (pendingSearch !== null) {
    if (matchesCurrentRoute()) return pendingSearch;
    forgetSearch();
  }
  return pathname === null ? "" : window.location.search;
}

/** Remember the query passed to the router. */
export function rememberSearch(query: string): void {
  pendingSearch = query;
  pendingPathname = currentPathname();
  requested.add(query);
}

/** Drop remembered state when the route (not just the query) changes. */
export function forgetSearch(): void {
  pendingSearch = null;
  pendingPathname = null;
  requested.clear();
}

/** Drop remembered state once the committed URL matches it. */
export function clearPendingSearchIfCommitted(searchParams: { toString(): string }): void {
  if (pendingSearch === null) return;
  if (!matchesCurrentRoute()) {
    forgetSearch();
    return;
  }
  const committed = searchParams.toString();
  if (committed === pendingSearch) {
    pendingSearch = null;
    requested.clear();
    return;
  }
  if (requested.has(committed)) {
    // An older edit from this burst landed; keep the newest pending query.
    requested.delete(committed);
    return;
  }
  // A URL from outside the edit chain (back/forward, a Link, another control)
  // won; discarding the stale pending query stops the next edit resurrecting it.
  pendingSearch = null;
  requested.clear();
}
