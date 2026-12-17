import { LocalTime } from "@/components/ui/local-time";

import type { AiringScheduleNode } from "@/features/anime/types/anime";

export function AnimeAiringScheduleList({ nodes }: { nodes: AiringScheduleNode[] }) {
  "use memo";
  if (nodes.length === 0) {
    return null;
  }

  return (
    <div
      tabIndex={0}
      role="list"
      aria-label="Upcoming episodes"
      className="max-h-[260px] space-y-0.5 overflow-y-auto scrollbar-thin focus-ring"
    >
      {nodes.map((node) => (
        <div
          key={`${node.episode}-${node.airingAt}`}
          role="listitem"
          className="flex items-center justify-between gap-4 rounded-[2px] px-1 py-2.5 transition-colors hover:bg-surface-1/40"
        >
          <span className="flex items-center gap-2 font-mono text-[0.8125rem] uppercase tracking-[0.1em] text-foreground">
            <span className="size-1 rounded-full bg-signal" />
            Episode {node.episode}
          </span>
          <LocalTime
            timestamp={node.airingAt}
            format="date-time"
            className="shrink-0 font-mono text-[0.75rem] tabular-nums text-muted-foreground"
          />
        </div>
      ))}
    </div>
  );
}
