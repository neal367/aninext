"use client";

import Link from "next/link";
import { useMemo } from "react";

import { BrowserOnly } from "@/components/ui/browser-only";
import { LocalTime } from "@/components/ui/local-time";
import { MediaImage } from "@/components/ui/media-image";
import { ViewAllLink } from "@/components/ui/view-all-link";
import { formatCountdown, getAiringPhase, getTitle } from "@/features/anime/lib/media-helpers";
import { animeHref } from "@/lib/routes";

import { useNow } from "../../hooks/use-now";
import { SectionHeader } from "../shared/section-header";

import type { AiringScheduleNode } from "@/features/anime/types/anime";

export function AiringHomeSection({ schedules }: { schedules: AiringScheduleNode[] }) {
  "use memo";
  // A single Date.now() at render froze every countdown on this strip until the
  // section happened to re-render; the airing views already tick on useNow.
  const now = useNow();

  const upcoming = useMemo(
    () =>
      schedules
        .filter((schedule) => schedule.airingAt > now)
        .sort((a, b) => a.airingAt - b.airingAt)
        .slice(0, 5),
    [schedules, now],
  );

  if (upcoming.length === 0) return null;

  return (
    <section
      aria-labelledby="tonight"
      className="rounded-[3px] border border-border-soft bg-surface-1/40 p-5 sm:p-7"
    >
      <SectionHeader
        id="tonight"
        index="03"
        title="Tonight"
        action={<ViewAllLink href="/airing">Full schedule</ViewAllLink>}
      />
      <ol className="grid grid-cols-1 gap-x-10 border-t border-border-soft lg:grid-cols-2 [&>*]:border-b [&>*]:border-border-soft">
        {upcoming.map((item) => {
          if (!item.media) return null;
          const title = getTitle(item.media.title);
          const phase = getAiringPhase(item.airingAt, now);
          const countdown = phase === "upcoming" ? formatCountdown(item.airingAt, now) : "";
          const isSoon = phase === "upcoming" && item.airingAt - now < 3600;

          return (
            <li key={`${item.media.id}-${item.episode}`}>
              <Link
                href={animeHref(item.media.id)}
                className="group flex items-center gap-4 py-3.5 focus-ring"
              >
                <span className="w-14 shrink-0 font-mono text-sm tabular-nums text-foreground">
                  <LocalTime timestamp={item.airingAt} />
                </span>
                <span className="relative aspect-[2/3] w-8 shrink-0 overflow-hidden rounded-[2px] bg-surface-2">
                  {item.media.coverImage.medium && (
                    <MediaImage
                      src={item.media.coverImage.medium}
                      alt=""
                      fill
                      sizes="32px"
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
                <span className="shrink-0 font-mono text-[0.8125rem] tabular-nums">
                  <BrowserOnly
                    fallback={
                      <span className="text-muted-foreground" aria-hidden>
                        —
                      </span>
                    }
                  >
                    <span className={isSoon ? "text-signal" : "text-muted-foreground"}>
                      {isSoon ? `in ${countdown}` : countdown}
                    </span>
                  </BrowserOnly>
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
    <section>
      <div className="mb-8 border-b border-border-soft pb-4">
        <div className="shimmer h-9 w-40 rounded-[2px]" />
      </div>
      <div className="divide-y divide-border-soft border-t border-border-soft">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 py-3.5">
            <div className="shimmer h-4 w-12 rounded-[2px]" />
            <div className="shimmer h-10 w-8 rounded-[2px]" />
            <div className="flex-1 space-y-2">
              <div className="shimmer h-4 w-3/5 rounded-[2px]" />
              <div className="shimmer h-2.5 w-20 rounded-[2px]" />
            </div>
            <div className="shimmer h-3 w-10 rounded-[2px]" />
          </div>
        ))}
      </div>
    </section>
  );
}
