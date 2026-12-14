/**
 * AniList entity ids are positive 32-bit integers.
 *
 * Shared by the staff, character and studio routes so a malformed URL becomes a
 * 404 before any origin request, not an AniList GraphQL error.
 */
export function parseEntityId(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;

  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0 || id > 2_147_483_647) return null;
  return id;
}
