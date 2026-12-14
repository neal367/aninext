import { CalendarPlusIcon } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { calendarHref } from "@/lib/routes";

import { AnimeAiringScheduleList } from "./anime-airing-schedule-list";

import type { AiringScheduleNode } from "@/features/anime/types/anime";

export function AnimeAiringSchedule({
  nodes,
  mediaId,
}: {
  nodes: AiringScheduleNode[];
  mediaId?: number | undefined;
}) {
  "use memo";
  if (nodes.length === 0) return null;

  return (
    <>
      <h2 className="mb-4 border-b border-border-soft pb-3 font-serif text-2xl leading-none tracking-[-0.03em]">
        Next episodes
      </h2>
      <AnimeAiringScheduleList nodes={nodes} />
      {mediaId !== undefined && (
        <a
          href={calendarHref(mediaId)}
          download
          className="mt-3 inline-flex min-h-9 items-center gap-1.5 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground focus-ring"
        >
          <CalendarPlusIcon aria-hidden="true" className="size-3.5" />
          Add to calendar
        </a>
      )}
    </>
  );
}

export function AnimeAiringScheduleSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="flex items-center justify-between border-b border-border-soft py-2.5"
        >
          <Skeleton className="h-3.5 w-20" />
          <Skeleton className="h-3 w-24" />
        </div>
      ))}
    </div>
  );
}
