"use client";

import Link from "next/link";
import { useMemo } from "react";

import { LocalTime } from "@/components/ui/local-time";
import { MediaImage } from "@/components/ui/media-image";
import { ViewAllLink } from "@/components/ui/view-all-link";
import { formatCountdown, getTitle } from "@/features/anime/lib/media-helpers";
import { animeHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { useNowSelector } from "../../hooks/use-now";
import { SectionHeader } from "../shared/section-header";

import type { AiringScheduleNode } from "@/features/anime/types/anime";

/** Updates only the countdown text, not the card around it. */
function TonightCountdown({ airingAt, initialNow }: { airingAt: number; initialNow: number }) {
  "use memo";
  const label = useNowSelector((now) => {
    const countdown = formatCountdown(airingAt, now);
    if (!countdown) return "";
    return airingAt - now < 3600 ? `in ${countdown}` : countdown;
  }, initialNow);
  const isSoon = label.startsWith("in ");
  return (
    <span
      className={cn(
        "font-mono text-[0.6875rem] uppercase tracking-[0.1em] tabular-nums",
        isSoon ? "text-signal" : "text-muted-foreground",
      )}
    >
      {label}
    </span>
  );
}

export function AiringHomeSection({
  schedules,
  initialNow,
  offsetMinutes,
}: {
  schedules: AiringScheduleNode[];
  initialNow: number;
  offsetMinutes?: number | undefined;
}) {
  "use memo";
  // Sort once by airtime; the selected list is represented by an index key
  // from the shared clock, so this section only re-renders when an episode
  // enters or leaves the visible six instead of every 30s tick.
  const ordered = useMemo(
    () => [...schedules].sort((a, b) => a.airingAt - b.airingAt),
    [schedules],
  );
  const upcomingIndexes = useNowSelector((now) => {
    const indexes: number[] = [];
    for (let index = 0; index < ordered.length && indexes.length < 6; index += 1) {
      const schedule = ordered[index];
      if (schedule && schedule.airingAt > now) indexes.push(index);
    }
    return indexes.join(",");
  }, initialNow);

  if (!upcomingIndexes) return null;
  const upcoming = upcomingIndexes.split(",").map((index) => ordered[Number(index)]);

  return (
    <section aria-labelledby="tonight" className="rounded-[3px] bg-surface-1/40 p-5 sm:p-7">
      <SectionHeader
        id="tonight"
        index="03"
        title="Tonight"
        action={<ViewAllLink href="/airing">Full schedule</ViewAllLink>}
      />
      <ol className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {upcoming.map((item) => {
          if (!item?.media) return null;
          const title = getTitle(item.media.title);

          return (
            <li key={`${item.media.id}-${item.episode}`}>
              <Link
                href={animeHref(item.media.id, title)}
                className="group flex h-full items-center gap-4 rounded-[3px] border border-border-soft/60 bg-background/45 p-3.5 transition-colors hover:border-signal/40 hover:bg-background/75 focus-ring"
              >
                <span className="flex w-16 shrink-0 flex-col items-center gap-1 border-r border-border-soft/60 pr-3 text-center">
                  <span className="font-mono text-[0.9375rem] tabular-nums text-foreground">
                    <LocalTime timestamp={item.airingAt} offsetMinutes={offsetMinutes} />
                  </span>
                  <TonightCountdown airingAt={item.airingAt} initialNow={initialNow} />
                </span>
                <span className="relative aspect-[2/3] w-11 shrink-0 overflow-hidden rounded-[2px] bg-surface-2">
                  {item.media.coverImage.medium && (
                    <MediaImage
                      src={item.media.coverImage.medium}
                      alt=""
                      fill
                      sizes="44px"
                      loading="lazy"
                      className="object-cover"
                    />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-serif text-base leading-snug text-foreground transition-colors group-hover:text-signal sm:text-lg">
                    {title}
                  </span>
                  <span className="mt-0.5 block font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground">
                    Episode {item.episode}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function AiringHomeSectionSkeleton() {
  return (
    <section className="rounded-[3px] bg-surface-1/40 p-5 sm:p-7">
      <div className="mb-6">
        <div className="shimmer h-9 w-40 rounded-[2px]" />
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-4 rounded-[3px] border border-border-soft/50 p-3.5"
          >
            <div className="flex w-16 shrink-0 flex-col items-center gap-2 border-r border-border-soft/40 pr-3">
              <div className="shimmer h-4 w-12 rounded-[2px]" />
              <div className="shimmer h-2.5 w-10 rounded-[2px]" />
            </div>
            <div className="shimmer h-16 w-11 shrink-0 rounded-[2px]" />
            <div className="flex-1 space-y-2">
              <div className="shimmer h-4 w-4/5 rounded-[2px]" />
              <div className="shimmer h-2.5 w-20 rounded-[2px]" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
