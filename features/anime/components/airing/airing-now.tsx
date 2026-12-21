"use client";

import { ArrowRightIcon, ClockIcon, PlayIcon, RadioIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useMemo } from "react";

import { LocalTime } from "@/components/ui/local-time";
import { MediaImage } from "@/components/ui/media-image";
import { Skeleton } from "@/components/ui/skeleton";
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
import { EpisodeProgress } from "../detail/episode-progress";
import { getPhase, isAdultContent } from "./airing-schedule-row";

import type { AiringScheduleNode, VisibleAiringSchedule } from "@/features/anime/types/anime";

function formatAgo(airingAt: number, now: number): string {
  const mins = Math.floor((now - airingAt) / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function AiringHeroStatus({
  airingAt,
  phase,
  initialNow,
}: {
  airingAt: number;
  phase: "aired" | "live" | "upcoming";
  initialNow: number;
}) {
  "use memo";
  const label = useNowSelector((now) => {
    if (phase === "live") return `Started ${formatAgo(airingAt, now)}`;
    if (phase === "upcoming") {
      const countdown = formatCountdown(airingAt, now);
      return countdown ? `In ${countdown}` : "";
    }
    return `Aired ${formatAgo(airingAt, now)}`;
  }, initialNow);
  return <>{label}</>;
}

function UpNextCountdown({ airingAt, initialNow }: { airingAt: number; initialNow: number }) {
  "use memo";
  const label = useNowSelector((now) => formatCountdown(airingAt, now), initialNow);
  if (!label) return null;
  return (
    <span className="shrink-0 text-right font-mono text-[0.75rem] tabular-nums text-signal">
      in {label}
    </span>
  );
}

export function AiringNow({
  schedules,
  offsetMinutes,
  initialNow,
}: {
  schedules: AiringScheduleNode[];
  offsetMinutes?: number | undefined;
  initialNow: number;
}) {
  "use memo";
  const items = useMemo(
    () =>
      schedules.filter(
        (schedule): schedule is VisibleAiringSchedule =>
          schedule.media !== undefined && !isAdultContent(schedule.media),
      ),
    [schedules],
  );
  const sorted = useMemo(() => [...items].sort((a, b) => a.airingAt - b.airingAt), [items]);

  // Re-render the hero only when the featured entry changes or its phase
  // flips. Countdown/ago text lives in small selector subscribers below.
  const structureKey = useNowSelector((now) => {
    const live = sorted.filter((schedule) => getPhase(schedule.airingAt, now) === "live");
    const upcoming = sorted.filter((schedule) => getPhase(schedule.airingAt, now) === "upcoming");
    const featured = live[0] ?? upcoming[0] ?? sorted[0];
    if (!featured) return "";
    const featuredIndex = sorted.indexOf(featured);
    const upNext = upcoming
      .filter((schedule) => schedule !== featured)
      .slice(0, 3)
      .map((schedule) => sorted.indexOf(schedule))
      .join(",");
    return `${featuredIndex}|${getPhase(featured.airingAt, now)}|${upNext}`;
  }, initialNow);

  if (!structureKey) return null;
  const [featuredIndexRaw, phaseRaw, upNextRaw] = structureKey.split("|");
  const featured = sorted[Number(featuredIndexRaw)];
  if (!featured) return null;
  const phase: "aired" | "live" | "upcoming" =
    phaseRaw === "live" || phaseRaw === "upcoming" ? phaseRaw : "aired";
  const upNext = (upNextRaw ? upNextRaw.split(",") : [])
    .map((index) => sorted[Number(index)])
    .filter((schedule): schedule is VisibleAiringSchedule => schedule !== undefined);

  const media = featured.media;
  const title = getTitle(media.title);
  const streamingLinks = getStreamingLinks(media.externalLinks);
  const banner = media.bannerImage;
  const cover = media.coverImage.extraLarge ?? media.coverImage.large;
  const color = media.coverImage.color;

  const label = phase === "live" ? "Live" : phase === "upcoming" ? "Next" : "Aired";

  return (
    <div className="space-y-4">
      <section
        aria-label={`${label}: ${title}`}
        className="relative overflow-hidden rounded-[3px] border border-border-soft/60 bg-surface-2"
      >
        {banner ? (
          <MediaImage
            src={banner}
            alt=""
            fill
            priority
            sizes="(min-width: 1280px) 60vw, 100vw"
            className="object-cover object-[50%_25%]"
          />
        ) : cover ? (
          <MediaImage
            src={cover}
            alt=""
            fill
            priority
            sizes="(min-width: 1280px) 60vw, 100vw"
            className="scale-110 object-cover object-[50%_25%] opacity-35 blur-2xl"
          />
        ) : color ? (
          <div className="absolute inset-0" style={{ backgroundColor: color }} />
        ) : null}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-background via-background/85 to-background/25" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/70 to-transparent" />

        <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-7">
          <Link
            href={animeHref(media.id, title)}
            aria-label={`Open ${title}`}
            className="group block shrink-0 self-start sm:self-center"
          >
            <div className="relative aspect-[2/3] w-20 overflow-hidden rounded-[3px] bg-surface-2 shadow-[0_20px_40px_-18px_rgba(0,0,0,0.9)] ring-1 ring-white/10 sm:w-24 md:w-28">
              {cover ? (
                <MediaImage
                  src={cover}
                  alt={`${title} cover`}
                  fill
                  sizes="112px"
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transform-none"
                />
              ) : null}
            </div>
          </Link>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5 font-mono text-[0.75rem] uppercase tracking-[0.16em]">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-0.5",
                  phase === "live"
                    ? "border-signal/50 bg-signal/15 text-signal"
                    : "border-border-soft bg-background/50 text-muted-foreground",
                )}
              >
                {phase === "live" ? (
                  <RadioIcon className="size-3 animate-pulse" />
                ) : (
                  <ClockIcon className="size-3" />
                )}
                {label}
              </span>
              <span className="flex items-center gap-1.5 tabular-nums text-muted-foreground">
                <LocalTime timestamp={featured.airingAt} offsetMinutes={offsetMinutes} />
                {media.format && <span>· {formatFormat(media.format)}</span>}
              </span>
            </div>

            <Link
              href={animeHref(media.id, title)}
              className="mt-2 block"
              aria-label={`Open ${title}`}
            >
              <h2 className="line-clamp-2 max-w-2xl font-serif text-2xl leading-[1.15] tracking-[-0.03em] text-foreground transition-colors hover:text-signal sm:text-3xl lg:text-4xl">
                {title}
              </h2>
            </Link>

            <p className="mt-2 font-mono text-[0.8125rem] uppercase tracking-[0.1em] text-muted-foreground">
              <AiringHeroStatus
                airingAt={featured.airingAt}
                phase={phase}
                initialNow={initialNow}
              />
            </p>

            <div className="mt-3 max-w-md">
              <EpisodeProgress
                episode={featured.episode}
                total={media.episodes}
                className="[&_[role=progressbar]]:max-w-full"
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Link
                href={animeHref(media.id, title)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-[2px] bg-signal px-3 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-signal-foreground transition-colors hover:bg-signal-strong focus-ring"
              >
                Open
                <ArrowRightIcon className="size-3" />
              </Link>

              {streamingLinks[0] && (
                <a
                  href={streamingLinks[0].url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-[2px] border border-border-soft bg-background/40 px-3 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:border-signal/50 hover:text-signal focus-ring"
                >
                  <PlayIcon className="size-3" />
                  Watch{streamingLinks[0].site ? ` on ${streamingLinks[0].site}` : ""}
                </a>
              )}

              {streamingLinks.slice(1, 3).map((link) => (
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
                  {link.site}
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>

      {upNext.length > 0 && (
        <section aria-label="Up next" className="space-y-2">
          <p className="font-mono text-[0.75rem] uppercase tracking-[0.16em] text-muted-foreground">
            Up next
          </p>
          <div className="grid grid-cols-1 gap-1.5 lg:grid-cols-3">
            {upNext.map((item) => {
              const itemMedia = item.media;
              const itemTitle = getTitle(itemMedia.title);
              return (
                <Link
                  key={`${itemMedia.id}-${item.episode}`}
                  href={animeHref(itemMedia.id, itemTitle)}
                  className="group flex items-center gap-3 rounded-[3px] border border-border-soft/50 bg-surface-1/20 px-3 py-2.5 transition-colors hover:border-border hover:bg-surface-1/35 focus-ring"
                >
                  <span className="flex w-12 shrink-0 flex-col gap-0.5 font-mono">
                    <LocalTime
                      timestamp={item.airingAt}
                      offsetMinutes={offsetMinutes}
                      className="text-[0.8125rem] tabular-nums text-foreground"
                    />
                    <span className="text-[0.6875rem] uppercase tracking-[0.1em] text-muted-foreground">
                      Ep {item.episode}
                    </span>
                  </span>
                  <span className="line-clamp-2 min-w-0 flex-1 font-serif text-sm leading-snug text-foreground transition-colors group-hover:text-signal sm:line-clamp-1">
                    {itemTitle}
                  </span>
                  <UpNextCountdown airingAt={item.airingAt} initialNow={initialNow} />
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

export function AiringNowSkeleton() {
  return (
    <div className="space-y-5">
      <div className="relative overflow-hidden rounded-[3px] bg-surface-2">
        <div className="absolute inset-0 shimmer" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-background via-background/80 to-transparent" />
        <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-7">
          <div className="hidden shrink-0 sm:block">
            <Skeleton className="aspect-[2/3] w-24 rounded-[3px] md:w-28" />
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-9 w-3/4 max-w-xl" />
            <Skeleton className="h-3 w-40" />
            <Skeleton className="h-1 w-56 rounded-full" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
      </div>
      <div className="space-y-2">
        <Skeleton className="h-3 w-14" />
        <div className="space-y-0.5">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="flex items-center gap-3 py-2.5">
              <Skeleton className="h-3.5 w-12" />
              <Skeleton className="h-4 w-2/3 max-w-md" />
              <Skeleton className="h-3 w-10" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
