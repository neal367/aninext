/**
 * Readable URL segment helpers for detail routes.
 *
 * The numeric id stays the identity; the slug is cosmetic and derived from the
 * current title/name. It is rebuilt on every link, canonical and sitemap entry,
 * so a renamed title simply gets a new canonical slug while old URLs still
 * resolve by id.
 */
export const MEDIA_SUBPAGE_SEGMENTS = ["cast", "episodes", "franchise", "reviews"] as const;

export type MediaSubpageSegment = (typeof MEDIA_SUBPAGE_SEGMENTS)[number];

const RESERVED_MEDIA_SLUGS: ReadonlySet<string> = new Set(MEDIA_SUBPAGE_SEGMENTS);
const MAX_SLUG_LENGTH = 80;

/** Lowercase ASCII slug: accents folded, punctuation collapsed to hyphens. */
export function slugify(value: string): string {
  const slug = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (slug.length <= MAX_SLUG_LENGTH) return slug;
  return slug.slice(0, MAX_SLUG_LENGTH).replace(/-+$/g, "");
}

/**
 * Slug for an anime/manga detail URL.
 *
 * Media subpages reserve `cast`, `episodes`, `franchise`, `reviews` at the first
 * segment after the id, so a title whose slug collides gets a `-title` suffix
 * rather than routing into the wrong page.
 */
export function mediaTitleSlug(title: string): string {
  const slug = slugify(title) || "title";
  return RESERVED_MEDIA_SLUGS.has(slug) ? `${slug}-title` : slug;
}

/** Slug for a character, staff or studio profile URL. */
export function entityNameSlug(name: string): string {
  return slugify(name) || "profile";
}
