import Image from "next/image";
import Link from "next/link";

import { LocalTime } from "@/components/ui/local-time";
import { MediaImage } from "@/components/ui/media-image";
import {
  formatCountdown,
  formatFormat,
  getFaviconUrl,
  getStreamingLinks,
  getTitle,
} from "@/features/anime/lib/media-helpers";
import { animeHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { useNowSelector } from "../../hooks/use-now";
import { isAdultAiringGenres } from "../../lib/airing";

import type { AiringScheduleNode, VisibleAiringSchedule } from "@/features/anime/types/anime";

export function ScheduleRow({
  item,
  initialNow,
  offsetMinutes,
}: {
  item: VisibleAiringSchedule;
  initialNow: number;
  offsetMinutes?: number | undefined;
}) {
  "use memo";
  const media = item.media;
  const title = getTitle(media.title);
  // Snapshot only the values this row actually displays. The shared clock can
  // tick twice a minute without re-rendering rows whose phase and label text
  // did not change.
  const status = useNowSelector((now) => {
    const phase = getPhase(item.airingAt, now);
    if (phase === "aired") return `aired:${formatAgo(item.airingAt, now)}`;
    if (phase === "upcoming") return `upcoming:${formatCountdown(item.airingAt, now)}`;
    return "live";
  }, initialNow);
  const separator = status.indexOf(":");
  const phase = (separator === -1 ? status : status.slice(0, separator)) as
    | "aired"
    | "live"
    | "upcoming";
  const label = separator === -1 ? "" : status.slice(separator + 1);
  const isLive = phase === "live";
  const isUpcoming = phase === "upcoming";
  const countdown = isUpcoming ? label : "";
  const streamingLinks = getStreamingLinks(media.externalLinks);
  const progress =
    media.episodes != null
      ? Math.min(100, Math.round((item.episode / media.episodes) * 100))
      : null;

  if (phase === "aired") {
    return (
      <Link
        href={animeHref(media.id, title)}
        className="cv-row group flex items-center gap-3 border-b border-border-soft/30 px-4 py-2 opacity-65 transition-colors last:border-b-0 hover:bg-surface-1/40 hover:opacity-100"
      >
        <span className="w-12 shrink-0 font-mono text-[0.8125rem] tabular-nums text-muted-foreground">
          <LocalTime timestamp={item.airingAt} offsetMinutes={offsetMinutes} />
        </span>
        <span className="relative aspect-[2/3] w-7 shrink-0 overflow-hidden rounded-[2px] bg-surface-2">
          {media.coverImage.medium && (
            <MediaImage
              src={media.coverImage.medium}
              alt=""
              fill
              sizes="28px"
              loading="lazy"
              className="object-cover"
            />
          )}
        </span>
        <span className="min-w-0 flex-1 truncate font-serif text-sm text-foreground transition-colors group-hover:text-signal">
          {title}
        </span>
        <span className="shrink-0 font-mono text-[0.75rem] text-muted-foreground">
          Ep {item.episode} · {label} ago
        </span>
      </Link>
    );
  }

  return (
    <div
      className={cn(
        "cv-row border-b border-border-soft/30 transition-colors last:border-b-0 hover:bg-surface-1/40",
        isLive && "bg-signal/[0.055] shadow-[inset_2px_0_0_var(--signal)]",
      )}
    >
      <Link href={animeHref(media.id, title)} className="group flex items-center gap-4 px-4 py-3">
        <div className="flex w-14 shrink-0 flex-col items-center gap-0.5">
          <LocalTime
            timestamp={item.airingAt}
            offsetMinutes={offsetMinutes}
            className={cn(
              "font-mono text-sm tabular-nums",
              isLive ? "text-signal" : "text-foreground",
            )}
          />
          <span
            className={cn(
              "font-mono text-[0.6875rem] uppercase tracking-[0.14em]",
              isLive ? "text-signal" : "text-muted-foreground",
            )}
          >
            {isLive ? "Live" : isUpcoming ? "Airs" : "Aired"}
          </span>
        </div>

        <div className="relative aspect-[2/3] w-14 shrink-0 overflow-hidden rounded-[2px] bg-surface-2">
          {media.coverImage.medium ? (
            <MediaImage
              src={media.coverImage.medium}
              alt=""
              fill
              sizes="56px"
              loading="lazy"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transform-none"
            />
          ) : (
            <div className="flex h-full items-center justify-center p-1 text-center font-mono text-[0.6875rem] text-muted-foreground">
              {title}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
            <p className="line-clamp-2 font-serif text-base leading-snug text-foreground transition-colors group-hover:text-signal sm:line-clamp-1 sm:text-lg">
              {title}
            </p>
            {isUpcoming && countdown && (
              <span className="shrink-0 rounded-[2px] border border-border-soft/60 bg-background/50 px-2 py-0.5 font-mono text-[0.75rem] tabular-nums text-muted-foreground">
                in {countdown}
              </span>
            )}
          </div>
          <p className="mt-0.5 font-mono text-[0.75rem] uppercase tracking-[0.1em] text-muted-foreground">
            Ep {item.episode}
            {media.episodes ? `/${media.episodes}` : ""}
            {media.format ? ` · ${formatFormat(media.format)}` : ""}
            {media.duration ? ` · ${media.duration}m` : ""}
          </p>
          {progress !== null && (
            <span className="mt-1.5 block h-px w-full max-w-48 overflow-hidden bg-border-soft">
              <span
                className={cn("block h-full", isLive ? "bg-signal" : "bg-foreground/35")}
                style={{ width: `${progress}%` }}
              />
            </span>
          )}
        </div>
      </Link>

      {streamingLinks.length > 0 && (
        <div className="flex items-center gap-3 px-4 pb-2.5 pl-[5.75rem]">
          {streamingLinks.slice(0, 3).map((link) => (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              title={`Watch on ${link.site ?? "streaming"}`}
              className="flex min-h-6 items-center gap-1 font-mono text-[0.75rem] uppercase tracking-[0.1em] text-muted-foreground transition-colors hover:text-signal"
            >
              {getFaviconUrl(link.url) ? (
                <Image
                  src={getFaviconUrl(link.url)}
                  alt=""
                  width={12}
                  height={12}
                  className="size-3"
                  unoptimized
                />
              ) : null}
              <span className="max-w-24 truncate">{link.site ?? "Watch"}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export function formatAgo(airingAt: number, now: number): string {
  const mins = Math.floor((now - airingAt) / 60);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

export function getPhase(airingAt: number, now: number): "aired" | "live" | "upcoming" {
  if (airingAt > now) return "upcoming";
  if (airingAt > now - 1800) return "live";
  return "aired";
}

export function isAdultContent(media: AiringScheduleNode["media"]): boolean {
  if (!media) return false;
  return isAdultAiringGenres(media.genres);
}
