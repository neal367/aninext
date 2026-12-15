import Image from "next/image";
import Link from "next/link";

import { BrowserOnly } from "@/components/ui/browser-only";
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

import { FILTER_ADULT_GENRES } from "../../lib/filter-constants";

import type { AiringScheduleNode, VisibleAiringSchedule } from "@/features/anime/types/anime";

export function ScheduleRow({
  item,
  now,
  offsetMinutes,
}: {
  item: VisibleAiringSchedule;
  now: number;
  offsetMinutes?: number | undefined;
}) {
  const media = item.media;
  const title = getTitle(media.title);
  const phase = getPhase(item.airingAt, now);
  const isLive = phase === "live";
  const isUpcoming = phase === "upcoming";
  const countdown = isUpcoming ? formatCountdown(item.airingAt, now) : "";
  const streamingLinks = getStreamingLinks(media.externalLinks);
  const progress =
    media.episodes != null
      ? Math.min(100, Math.round((item.episode / media.episodes) * 100))
      : null;

  if (phase === "aired") {
    return (
      <Link
        href={animeHref(media.id, title)}
        aria-label={`Open ${title}`}
        className="group flex items-center gap-3 rounded-[2px] px-1 py-1.5 opacity-65 transition-colors hover:bg-surface-1/40 hover:opacity-100"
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
          Ep {item.episode} ·{" "}
          <BrowserOnly fallback={<span aria-hidden>—</span>}>
            {formatAgo(item.airingAt, now)} ago
          </BrowserOnly>
        </span>
      </Link>
    );
  }

  return (
    <div
      className={cn(
        "rounded-[2px] transition-colors hover:bg-surface-1/40",
        isLive && "bg-signal/[0.045]",
      )}
    >
      <Link
        href={animeHref(media.id, title)}
        aria-label={`Open ${title}`}
        className="group flex items-center gap-4 py-3"
      >
        <div className="flex w-14 shrink-0 flex-col items-center gap-0.5">
          <LocalTime
            timestamp={item.airingAt}
            offsetMinutes={offsetMinutes}
            className={cn(
              "font-mono text-sm tabular-nums",
              isLive ? "font-semibold text-signal" : "font-medium text-foreground",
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
              <BrowserOnly
                fallback={
                  <span className="shrink-0 font-mono text-[0.8125rem] tabular-nums text-muted-foreground">
                    —
                  </span>
                }
              >
                <span className="shrink-0 font-mono text-[0.8125rem] tabular-nums text-muted-foreground">
                  in {countdown}
                </span>
              </BrowserOnly>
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
        <div className="flex items-center gap-3 pb-2 pl-[4.5rem]">
          {streamingLinks.slice(0, 3).map((link) => (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              title={`Watch on ${link.site ?? "streaming"}`}
              className="flex items-center gap-1 font-mono text-[0.75rem] uppercase tracking-[0.1em] text-muted-foreground transition-colors hover:text-foreground"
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
  return (
    media.genres?.some((genre) =>
      FILTER_ADULT_GENRES.includes(genre as (typeof FILTER_ADULT_GENRES)[number]),
    ) ?? false
  );
}
