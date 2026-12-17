import { ThumbsUpIcon } from "lucide-react";
import Link from "next/link";

import { ScrollRail } from "@/components/ui/scroll-rail";
import { MediaCard, MediaCardSkeleton } from "@/features/anime/components/shared/media-card";
import { userHref } from "@/lib/routes";

import { EmptyState } from "../shared/empty-state";

import type { Media, RecommendationNode } from "@/features/anime/types/anime";

const compactNumber = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const wideNumber = new Intl.NumberFormat("en-US");

export function AnimeRecommendations({ nodes }: { nodes: RecommendationNode[] }) {
  "use memo";
  const seen = new Set<number>();
  const uniqueNodes: Array<{ node: RecommendationNode; media: Media }> = [];
  for (const node of nodes) {
    const media = node.mediaRecommendation;
    // Removed or hidden entries come back as null recommendations.
    if (!media || seen.has(media.id)) continue;
    seen.add(media.id);
    uniqueNodes.push({ node, media });
  }

  if (uniqueNodes.length === 0) {
    return (
      <EmptyState
        icon={ThumbsUpIcon}
        title="No recommendations yet"
        description="AniList has no community recommendations for this title yet."
      />
    );
  }

  return (
    <ScrollRail label="Recommended titles">
      {uniqueNodes.map(({ node, media }) => {
        const rating = node.rating && node.rating > 0 ? node.rating : undefined;
        return (
          <div
            key={media.id}
            className="w-[42vw] max-w-[170px] shrink-0 snap-start space-y-1.5 sm:w-40 lg:w-auto lg:min-w-[140px] lg:max-w-[220px] lg:flex-1"
          >
            <MediaCard
              media={media}
              viewTransition
              preview={false}
              sizes="(min-width: 1024px) 18vw, (min-width: 640px) 160px, 42vw"
            />
            <div className="flex min-h-4 items-center justify-between gap-2 font-mono text-[0.6875rem] text-muted-foreground">
              {rating !== undefined ? (
                <span
                  className="inline-flex shrink-0 items-center gap-1 tabular-nums"
                  title={`${wideNumber.format(rating)} recommendation votes`}
                >
                  <ThumbsUpIcon aria-hidden="true" className="size-3 text-signal" />
                  {compactNumber.format(rating)}
                  <span className="sr-only"> recommendation votes</span>
                </span>
              ) : (
                <span aria-hidden="true" />
              )}
              {node.user && (
                <span className="min-w-0 truncate" title={`Recommended by ${node.user.name}`}>
                  by{" "}
                  <Link
                    href={userHref(node.user.name)}
                    transitionTypes={["nav-forward"]}
                    className="rounded-[2px] normal-case tracking-normal underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring"
                  >
                    {node.user.name}
                  </Link>
                </span>
              )}
            </div>
          </div>
        );
      })}
    </ScrollRail>
  );
}

export function AnimeRecommendationsSkeleton() {
  return (
    <div className="flex gap-4 overflow-hidden sm:gap-5">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="w-[42vw] max-w-[170px] shrink-0 sm:w-40 lg:w-auto lg:min-w-[140px] lg:max-w-[220px] lg:flex-1"
        >
          <MediaCardSkeleton />
          <div className="shimmer mt-1.5 h-3 w-2/3 rounded-[2px]" />
        </div>
      ))}
    </div>
  );
}
