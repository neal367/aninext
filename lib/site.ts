/**
 * The canonical origin. `metadataBase`, the sitemap and robots.txt all need it,
 * and they used to spell it out three times — so a rename could leave a
 * sitemap pointing at a host the metadata does not claim.
 */
export const SITE_URL = process.env["NEXT_PUBLIC_SITE_URL"] ?? "https://ani-next.vercel.app";
