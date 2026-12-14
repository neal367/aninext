import type { StaffEdge } from "../types/anime";

// AniList credits include letterers, touch-up artists, and translators. The
// hero and About panel only want the primary creators; an exact-role match is
// what keeps "Touch-up Art & Lettering" out of the author line.
const PRIMARY_AUTHOR_ROLES = /^(story|art|story & art|author|original story)$/i;

export function isPrimaryAuthorRole(role: string): boolean {
  return PRIMARY_AUTHOR_ROLES.test(role.trim());
}

export function getPrimaryAuthors(staff: StaffEdge[], limit = 2): StaffEdge[] {
  return staff.filter((edge) => isPrimaryAuthorRole(edge.role)).slice(0, limit);
}
