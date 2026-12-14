/**
 * Route params arrive percent-encoded, but a tag name is also a valid plain
 * string. Decode defensively so a malformed `%` sequence does not 500 the page.
 */
export function decodeTagParam(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
