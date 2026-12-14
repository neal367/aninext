import { ThumbsUpIcon } from "lucide-react";
import Link from "next/link";

import { MediaCard, MediaCardSkeleton } from "@/features/anime/components/shared/media-card";
import { userHref } from "@/lib/routes";

import { EmptyState } from "../shared/empty-state";

import type { RecommendationNode } from "@/features/anime/types/anime";

const compactNumber = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function AnimeRecommendations({ nodes }: { nodes: RecommendationNode[] }) {
  "use memo";
  if (nodes.length === 0) {
    return (
      <EmptyState
        icon={ThumbsUpIcon}
        title="No recommendations"
        description="No recommendations available yet."
      />
    );
  }

  const seen = new Set<number>();
  const uniqueNodes = nodes.filter((node) => {
    const media = node.mediaRecommendation;
    if (!media) return true;
    if (seen.has(media.id)) return false;
    seen.add(media.id);
    return true;
  });

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 2xl:grid-cols-6">
      {uniqueNodes.map((node) => {
        const media = node.mediaRecommendation;
        // Removed or hidden entries come back as null recommendations.
        if (!media) return null;
        return (
          <div key={media.id} className="space-y-1.5">
            <MediaCard media={media} viewTransition />
            {(node.rating !== undefined || node.user) && (
              <p className="font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-muted-foreground">
                {node.rating !== undefined && (
                  <span>{compactNumber.format(node.rating)} recommend</span>
                )}
                {node.rating !== undefined && node.user && <span> · </span>}
                {node.user && (
                  <Link
                    href={userHref(node.user.name)}
                    transitionTypes={["nav-forward"]}
                    className="rounded-[2px] normal-case tracking-normal underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
                  >
                    {node.user.name}
                  </Link>
                )}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function AnimeRecommendationsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 2xl:grid-cols-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <MediaCardSkeleton key={i} />
      ))}
    </div>
  );
}
