import { ExternalLinkIcon, PlayIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import {
  isSafeExternalUrl,
  getStreamingLinks,
  getFaviconUrl,
} from "@/features/anime/lib/media-helpers";
import { episodesHref } from "@/lib/routes";

import { EmptyState } from "../shared/empty-state";

import type { Media, MediaExternalLink, StreamingEpisode } from "@/features/anime/types/anime";

export function AnimeStreamingEpisodes({ media }: { media: Media }) {
  "use memo";
  const episodes = media.streamingEpisodes?.filter(hasSafeStreamingUrl);

  if (episodes && episodes.length > 0)
    return <EpisodeList episodes={episodes} totalEpisodes={media.episodes} mediaId={media.id} />;

  // AniList rarely indexes per-episode entries for current-season titles
  // (verified: trending rows return []) while externalLinks still carries
  // STREAMING sites. Fall back to site links instead of an empty panel.
  const sites = getStreamingLinks(media.externalLinks).filter((link) =>
    isSafeExternalUrl(link.url),
  );
  if (sites.length > 0) return <StreamingSiteList sites={sites} />;

  return <EmptyState icon={PlayIcon} title="No streams" />;
}

function EpisodeList({
  episodes,
  totalEpisodes,
  mediaId,
}: {
  episodes: (StreamingEpisode & { url: string })[];
  totalEpisodes?: number | undefined;
  mediaId: number;
}) {
  return (
    <div>
      <div className="max-h-[420px] overflow-y-auto scrollbar-thin">
        <div className="space-y-0.5">
          {episodes.map((ep, i) => (
            <a
              key={`${ep.url}-${i}`}
              href={ep.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group row-link"
            >
              {ep.thumbnail ? (
                <div className="row-thumb">
                  <Image
                    src={ep.thumbnail}
                    alt=""
                    fill
                    sizes="96px"
                    unoptimized
                    className="object-cover transition-transform duration-300 group-hover:scale-105 transform-gpu"
                  />
                </div>
              ) : (
                <span className="flex size-[54px] shrink-0 items-center justify-center rounded border border-border-soft font-mono text-sm text-muted-foreground bg-surface-1">
                  {String(i + 1).padStart(2, "0")}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="row-title font-semibold">{ep.title || `Episode ${i + 1}`}</p>
                {ep.site && (
                  <p className="mt-0.5 font-mono text-[0.8125rem] uppercase tracking-[0.06em] text-muted-foreground">
                    {ep.site}
                  </p>
                )}
              </div>
              <ExternalLinkIcon className="size-3.5 shrink-0 text-muted-foreground group-hover:text-signal transition-colors" />
            </a>
          ))}
        </div>
      </div>
      {totalEpisodes !== undefined && totalEpisodes > episodes.length && (
        <Link
          href={episodesHref(mediaId)}
          className="mt-2 inline-flex min-h-10 items-center px-1 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
        >
          All {totalEpisodes} episodes →
        </Link>
      )}
    </div>
  );
}

/** Streaming-site fallback shared by the detail watch shelf and the episodes subpage. */
export function StreamingSiteList({ sites }: { sites: MediaExternalLink[] }) {
  return (
    <div className="max-h-[420px] overflow-y-auto scrollbar-thin">
      <div className="space-y-0.5">
        {sites.map((link) => {
          const favicon = getFaviconUrl(link.url);
          return (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group row-link"
            >
              <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-[2px] bg-surface-1">
                {favicon ? (
                  <Image
                    src={favicon}
                    alt=""
                    width={22}
                    height={22}
                    unoptimized
                    className="size-5 rounded-[2px]"
                  />
                ) : (
                  <PlayIcon className="size-4 text-muted-foreground" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 font-serif text-sm text-foreground transition-colors group-hover:text-signal">
                  Watch on {link.site}
                </p>
                <p className="mt-0.5 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground">
                  Streaming
                </p>
              </div>
              <ExternalLinkIcon className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-signal" />
            </a>
          );
        })}
      </div>
    </div>
  );
}

function hasSafeStreamingUrl(
  episode: StreamingEpisode,
): episode is StreamingEpisode & { url: string } {
  return isSafeExternalUrl(episode.url);
}

export function AnimeStreamingEpisodesSkeleton() {
  return (
    <div className="space-y-0.5">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 py-3">
          <div className="shimmer h-[54px] w-[96px]" />
          <div className="flex-1 space-y-2">
            <div className="shimmer h-3 w-3/4 rounded" />
            <div className="shimmer h-2.5 w-1/3 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}
