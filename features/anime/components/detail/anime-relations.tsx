import { LinkIcon } from "lucide-react";
import Link from "next/link";

import { MediaImage } from "@/components/ui/media-image";
import { Skeleton } from "@/components/ui/skeleton";
import { getTitle, getCover, isSafeExternalUrl } from "@/features/anime/lib/media-helpers";
import { mediaHref } from "@/lib/routes";

import { EmptyState } from "../shared/empty-state";

import type { RelationEdge } from "@/features/anime/types/anime";

function typeLabel(type: string | undefined): string | undefined {
  if (!type || type === "ANIME") return undefined;
  if (type === "MANGA") return "Manga";
  return type.charAt(0) + type.slice(1).toLowerCase();
}

export function AnimeRelations({ edges }: { edges: RelationEdge[] }) {
  if (edges.length === 0) {
    return <EmptyState icon={LinkIcon} title="No related titles" />;
  }

  return (
    <div
      tabIndex={0}
      role="list"
      aria-label="Related titles"
      className="max-h-[360px] space-y-0.5 overflow-y-auto scrollbar-thin focus-ring"
    >
      {edges.map((edge, i) => {
        const node = edge.node;
        // Related entries that were removed upstream arrive without a node.
        if (!node) return null;
        const title = getTitle(node.title);
        // 32px box: medium is the right source, not the 230px "large".
        const cover = getCover(node.coverImage, "medium");
        const color = node.coverImage.color;
        const isAnime = node.type === undefined || node.type === "ANIME";
        const isInternal = isAnime || node.type === "MANGA";
        const externalUrl =
          !isInternal && isSafeExternalUrl(node.siteUrl) ? node.siteUrl : undefined;
        const length = node.type === "MANGA" && node.chapters ? `${node.chapters} ch` : undefined;
        const meta = [edge.relationType.replaceAll("_", " "), typeLabel(node.type), length]
          .filter(Boolean)
          .join(" · ");

        const row = (
          <>
            <div
              className="relative h-12 w-8 shrink-0 overflow-hidden rounded-[2px] bg-surface-2"
              style={color ? { backgroundColor: color } : undefined}
            >
              {cover ? (
                <MediaImage
                  src={cover}
                  alt={title}
                  fill
                  sizes="32px"
                  className="object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
                />
              ) : (
                <div
                  className="flex h-full items-center justify-center p-1"
                  style={color ? { backgroundColor: `${color}35` } : undefined}
                >
                  <span className="line-clamp-3 text-center font-mono text-[0.6875rem] uppercase text-muted-foreground">
                    {title}
                  </span>
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="row-title">{title}</p>
              <p className="row-sub">{meta}</p>
            </div>
          </>
        );

        return (
          <div key={`${node.id}-${i}`} role="listitem">
            {isInternal ? (
              <Link
                href={mediaHref(node)}
                className="group flex items-center gap-3 rounded-[2px] px-1 py-2.5 transition-colors hover:bg-surface-1/40"
              >
                {row}
              </Link>
            ) : externalUrl ? (
              <a
                href={externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open ${title} on AniList`}
                className="group flex items-center gap-3 rounded-[2px] px-1 py-2.5 transition-colors hover:bg-surface-1/40"
              >
                {row}
              </a>
            ) : (
              <div className="flex items-center gap-3 px-1 py-2.5">{row}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function AnimeRelationsSkeleton() {
  return (
    <div className="space-y-0.5">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 py-2.5">
          <Skeleton className="h-12 w-8 shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-3/4" />
            <Skeleton className="h-2.5 w-16" />
          </div>
        </div>
      ))}
    </div>
  );
}
