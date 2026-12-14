/**
 * Shared route-param parsing for page-driven listings.
 *
 * One implementation so every paginated page clamps and defaults the same
 * way: first value wins for repeated params, non-numeric or out-of-range
 * values fall back to page 1 (or null for ids).
 */
export function firstParamValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** `?page=` as a 1-based page number clamped to `max`. */
export function parsePageParam(value: string | string[] | undefined, max = 100): number {
  const raw = firstParamValue(value);
  if (!raw || !/^\d+$/.test(raw)) return 1;
  return Math.min(max, Math.max(1, Number(raw)));
}

/** A positive integer id param, or null when absent/invalid. */
export function parsePositiveIntParam(value: string | string[] | undefined): number | null {
  const raw = firstParamValue(value);
  if (!raw || !/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
