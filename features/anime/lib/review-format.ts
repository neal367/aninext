import type { Review } from "../types/anime";

const reviewDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export function formatReviewDate(createdAt: number | undefined): string | undefined {
  if (createdAt === undefined || !Number.isFinite(createdAt)) return undefined;
  return reviewDate.format(new Date(createdAt * 1000));
}

export function helpfulPercent(review: Review): number | undefined {
  if (
    review.rating === undefined ||
    review.ratingAmount === undefined ||
    review.ratingAmount <= 0
  ) {
    return undefined;
  }
  return Math.round((review.rating / review.ratingAmount) * 100);
}

/**
 * AniList review bodies are user-authored Markdown with occasional raw HTML and
 * empty-link decorations. Strip the markup that would otherwise render as
 * literal `<br>` / `~~~` text before handing the body to react-markdown.
 */
/**
 * Thread bodies use AniList's `img(url)` embed syntax, which stock Markdown
 * renders literally. Convert embeds to image Markdown first, then apply the
 * review cleaner (which strips raw HTML instead of trusting it — AniList's
 * own Markdown→HTML conversion passes `<script>` through unsanitised).
 */
export function prepareThreadMarkdown(body: string): string {
  return cleanReviewMarkdown(body.replace(/img\((https?:\/\/[^\s)]+)\)/g, "![]($1)"));
}

export function cleanReviewMarkdown(body: string): string {
  return body
    .replace(/<br\s*\/?>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\[([^\]]+)\]\(\s*\)/g, "$1")
    .replace(/~~~+/g, "~~")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .trim();
}
