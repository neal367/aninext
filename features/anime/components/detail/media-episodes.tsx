import { ExternalLinkIcon, PlayIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { LocalTime } from "@/components/ui/local-time";
import { MediaImage } from "@/components/ui/media-image";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getMediaEpisodes } from "@/features/anime/anime-queries";
import { getCover, getTitle, isSafeExternalUrl } from "@/features/anime/lib/media-helpers";
import { safeRead } from "@/features/anime/lib/safe-read";
import { animeHref } from "@/lib/routes";

import { EmptyState } from "../shared/empty-state";
import { SectionHeader } from "../shared/section-header";

export async function MediaEpisodesSection({ id }: { id: number | null }) {
  if (id === null) notFound();

  const result = await safeRead(() => getMediaEpisodes(id));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  if (!result.data) notFound();

  const media = result.data;
  const title = getTitle(media.title);
  const cover = getCover(media.coverImage, "large");
  const episodes = (media.streamingEpisodes ?? []).filter((episode) =>
    isSafeExternalUrl(episode.url),
  );
  const upcoming = media.airingSchedule.nodes;

  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <Link
        href={animeHref(media.id)}
        transitionTypes={["nav-back"]}
        className="group flex items-center gap-4 focus-ring"
      >
        <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-[2px] bg-surface-2">
          {cover ? (
            <MediaImage
              src={cover}
              alt={`${title} cover`}
              fill
              sizes="56px"
              className="object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center p-1 text-center font-mono text-[0.625rem] uppercase text-muted-foreground">
              {title}
            </div>
          )}
        </div>
        <div className="min-w-0">
          <p className="font-mono text-[0.75rem] uppercase tracking-[0.16em] text-signal">
            Episodes
          </p>
          <h1 className="display mt-1 line-clamp-2 text-[clamp(1.8rem,4vw,3rem)]">{title}</h1>
          {media.episodes !== undefined && (
            <p className="mt-1 font-mono text-[0.8125rem] uppercase tracking-[0.1em] text-muted-foreground">
              {media.episodes} episodes
            </p>
          )}
        </div>
      </Link>

      {upcoming.length > 0 && (
        <section aria-label="Upcoming episodes" className="mt-12">
          <SectionHeader title="Upcoming" />
          <div className="grid grid-cols-1 gap-x-10 border-t border-border-soft sm:grid-cols-2 xl:grid-cols-3">
            {upcoming.map((schedule) => (
              <div
                key={schedule.episode}
                className="flex items-baseline justify-between gap-4 border-b border-border-soft py-3"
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
        {episodes.length === 0 ? (
          <EmptyState icon={PlayIcon} title="No streams indexed" />
        ) : (
          <div className="grid grid-cols-1 gap-x-10 border-t border-border-soft xl:grid-cols-2 [&>*]:border-b [&>*]:border-border-soft">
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
                  <p className="row-title font-semibold">
                    {episode.title || `Episode ${index + 1}`}
                  </p>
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
      <div className="mt-10 divide-y divide-border-soft border-t border-border-soft">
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
