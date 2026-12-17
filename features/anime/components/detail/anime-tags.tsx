import { ChevronDownIcon } from "lucide-react";
import Link from "next/link";

import { Skeleton } from "@/components/ui/skeleton";
import { tagHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import type { MediaTag, MediaType } from "@/features/anime/types/anime";

/**
 * AniList tags, ordered by relevance.
 *
 * Genres are the broad shelf; tags are the specific descriptors ("Isekai",
 * "Time Skip", "Unreliable Narrator"). Spoiler tags are collapsed so the
 * section never gives away a twist, and adult tags are omitted like the genre
 * list does.
 */
export function AnimeTags({
  tags,
  mediaType = "ANIME",
}: {
  tags: MediaTag[];
  mediaType?: MediaType;
}) {
  "use memo";
  const visible = tags
    .filter((tag) => !tag.isAdult && !tag.isGeneralSpoiler && !tag.isMediaSpoiler)
    .sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0));
  const spoilers = tags
    .filter((tag) => !tag.isAdult && (tag.isGeneralSpoiler || tag.isMediaSpoiler))
    .sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0));

  if (visible.length === 0 && spoilers.length === 0) return null;

  const primaryVisible = visible.slice(0, 12);
  const extraVisible = visible.slice(12);
  const summaryClass =
    "flex min-h-8 cursor-pointer list-none items-center gap-1.5 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-signal focus-ring [&::-webkit-details-marker]:hidden";

  return (
    <div className="space-y-3">
      {primaryVisible.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {primaryVisible.map((tag) => (
            <Tag key={tag.id} tag={tag} mediaType={mediaType} />
          ))}
        </div>
      )}

      {extraVisible.length > 0 && (
        <details className="group">
          <summary className={summaryClass}>
            <ChevronDownIcon className="size-3 transition-transform group-open:rotate-180" />
            {extraVisible.length} more {extraVisible.length === 1 ? "tag" : "tags"}
          </summary>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {extraVisible.map((tag) => (
              <Tag key={tag.id} tag={tag} mediaType={mediaType} />
            ))}
          </div>
        </details>
      )}

      {spoilers.length > 0 && (
        <details className="group">
          <summary className={summaryClass}>
            <ChevronDownIcon className="size-3 transition-transform group-open:rotate-180" />
            {spoilers.length} spoiler {spoilers.length === 1 ? "tag" : "tags"}
          </summary>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {spoilers.map((tag) => (
              <Tag key={tag.id} tag={tag} spoiler mediaType={mediaType} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

function Tag({
  tag,
  spoiler = false,
  mediaType = "ANIME",
}: {
  tag: MediaTag;
  spoiler?: boolean;
  mediaType?: MediaType;
}) {
  const className = cn(
    "inline-flex items-center rounded-[2px] border border-border-soft bg-surface-1 px-2 py-1 font-mono text-[0.75rem] leading-none text-muted-foreground transition-colors hover:border-signal/60 hover:text-signal focus-ring",
    spoiler && "border-dashed",
  );

  return (
    <Link href={tagHref(tag.name, mediaType)} title={tag.description} className={className}>
      {tag.name}
    </Link>
  );
}

export function AnimeTagsSkeleton() {
  return (
    <div className="flex flex-wrap gap-1.5">
      {Array.from({ length: 8 }).map((_, index) => (
        <Skeleton key={index} className="h-6 w-16" />
      ))}
    </div>
  );
}
