import { ExternalLinkIcon, PlayIcon } from "lucide-react";
import Image from "next/image";
import { notFound } from "next/navigation";

import { LocalTime } from "@/components/ui/local-time";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getMediaEpisodes } from "@/features/anime/anime-queries";
import { formatEpisodeCount } from "@/features/anime/lib/entity-format";
import { getStreamingLinks, isSafeExternalUrl } from "@/features/anime/lib/media-helpers";
import { safeRead } from "@/features/anime/lib/safe-read";
import { mediaHref } from "@/lib/routes";

import { EmptyActionLink, EmptyState } from "../shared/empty-state";
import { SectionHeader } from "../shared/section-header";
import { StreamingSiteList } from "./anime-streaming-episodes";
import { MediaSubpageHeader } from "./media-subpage-header";

export async function MediaEpisodesSection({ id }: { id: number | null }) {
  if (id === null) notFound();

  const result = await safeRead(() => getMediaEpisodes(id));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  if (!result.data) notFound();

  const media = result.data;
  const episodes = (media.streamingEpisodes ?? []).filter((episode) =>
    isSafeExternalUrl(episode.url),
  );
  const sites = getStreamingLinks(media.externalLinks).filter((link) =>
    isSafeExternalUrl(link.url),
  );
  const upcoming = media.airingSchedule.nodes;

  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <MediaSubpageHeader
        media={media}
        label="Episodes"
        meta={formatEpisodeCount(media.episodes)}
      />

      {upcoming.length > 0 && (
        <section aria-label="Upcoming episodes" className="mt-12">
          <SectionHeader title="Upcoming" />
          <div className="grid grid-cols-1 gap-x-10 sm:grid-cols-2 xl:grid-cols-3">
            {upcoming.map((schedule) => (
              <div
                key={`${schedule.episode}-${schedule.airingAt}`}
                className="flex items-baseline justify-between gap-4 rounded-[2px] px-1 py-3"
              >
                <p className="font-serif text-[1.05rem] text-foreground">
                  Episode {schedule.episode}
                </p>
                <LocalTime
                  timestamp={schedule.airingAt}
                  format="date-time"
                  className="font-mono text-[0.8125rem] tabular-nums text-muted-foreground"
                />
              </div>
            ))}
          </div>
        </section>
      )}

      <section aria-label="Streaming episodes" className="mt-12">
        <SectionHeader title="Watch" />
        {episodes.length === 0 && sites.length > 0 ? (
          <div className="max-w-md">
            <StreamingSiteList sites={sites} />
          </div>
        ) : episodes.length === 0 ? (
          <EmptyState
            icon={PlayIcon}
            title="No streams indexed"
            description="AniList doesn't list streaming sites or per-episode links for this title yet."
            action={<EmptyActionLink href={mediaHref(media)}>Back to overview</EmptyActionLink>}
          />
        ) : (
          <div className="grid grid-cols-1 gap-x-10 xl:grid-cols-2">
            {episodes.map((episode, index) => (
              <a
                key={`${episode.url}-${index}`}
                href={episode.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group row-link"
              >
                {episode.thumbnail ? (
                  <div className="row-thumb">
                    <Image
                      src={episode.thumbnail}
                      alt=""
                      fill
                      sizes="96px"
                      unoptimized
                      className="object-cover transition-transform duration-300 group-hover:scale-105 transform-gpu"
                    />
                  </div>
                ) : (
                  <span className="flex size-[54px] shrink-0 items-center justify-center rounded border border-border-soft font-mono text-sm text-muted-foreground bg-surface-1">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="row-title">{episode.title || `Episode ${index + 1}`}</p>
                  {episode.site && (
                    <p className="mt-0.5 font-mono text-[0.8125rem] uppercase tracking-[0.06em] text-muted-foreground">
                      {episode.site}
                    </p>
                  )}
                </div>
                <ExternalLinkIcon className="size-3.5 shrink-0 text-muted-foreground group-hover:text-signal transition-colors" />
              </a>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function MediaEpisodesSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="space-y-4">
        <div className="shimmer h-4 w-24 rounded-[2px]" />
        <div className="shimmer h-12 w-2/3 rounded-[2px]" />
      </div>
      <div className="mt-10 space-y-0.5">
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
    </div>
  );
}
