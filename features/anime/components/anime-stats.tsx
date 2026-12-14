import { Skeleton } from "@/components/ui/skeleton";

import type { Media, MediaRank } from "@/features/anime/types/anime";

const compactNumber = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** AniList list statuses, in the order a reader is most likely to care about. */
const STATUS_ORDER = ["CURRENT", "REPEATING", "PLANNING", "COMPLETED", "PAUSED", "DROPPED"];

const STATUS_META: Record<string, { label: string; className: string }> = {
  CURRENT: { label: "Watching", className: "bg-signal" },
  REPEATING: { label: "Rewatching", className: "bg-signal/60" },
  PLANNING: { label: "Planning", className: "bg-foreground/35" },
  COMPLETED: { label: "Completed", className: "bg-foreground/70" },
  PAUSED: { label: "Paused", className: "bg-muted-foreground/60" },
  DROPPED: { label: "Dropped", className: "bg-muted-foreground/35" },
};

function statusOrder(status: string): number {
  const index = STATUS_ORDER.indexOf(status);
  return index === -1 ? STATUS_ORDER.length : index;
}

function statusMeta(status: string, kind: "anime" | "manga"): { label: string; className: string } {
  const base = STATUS_META[status] ?? {
    label: status.charAt(0) + status.slice(1).toLowerCase(),
    className: "bg-foreground/50",
  };
  if (kind === "manga" && status === "CURRENT") return { ...base, label: "Reading" };
  if (kind === "manga" && status === "REPEATING") return { ...base, label: "Rereading" };
  return base;
}

function rankScope(rank: MediaRank): string {
  if (rank.allTime) return "All time";
  if (rank.season && rank.year) {
    return `${rank.season.charAt(0) + rank.season.slice(1).toLowerCase()} ${rank.year}`;
  }
  if (rank.year) return String(rank.year);
  return "Overall";
}

function rankLabel(rank: MediaRank): string {
  if (rank.type === "RATED") return "Rated";
  if (rank.type === "POPULAR") return "Popular";
  return rank.type.charAt(0) + rank.type.slice(1).toLowerCase();
}

/**
 * Community stats for the detail sidebar.
 *
 * One compact panel instead of three separate sections: member counts, the
 * score histogram, AniList rank badges, and the list-status split. Every piece
 * is optional, so a media entry with partial stats still renders the rest.
 */
export function AnimeStats({ media, kind = "anime" }: { media: Media; kind?: "anime" | "manga" }) {
  "use memo";
  const distribution = media.stats?.scoreDistribution ?? [];
  const statuses = media.stats?.statusDistribution ?? [];
  const rankings = media.rankings ?? [];
  const trendValues = [...(media.trends ?? [])]
    .sort((a, b) => a.date - b.date)
    .map((trend) => trend.trending);
  const progression = [...(media.stats?.airingProgression ?? [])].sort(
    (a, b) => a.episode - b.episode,
  );
  const hasMembers = media.popularity !== undefined || media.favourites !== undefined;

  if (
    !hasMembers &&
    distribution.length === 0 &&
    statuses.length === 0 &&
    rankings.length === 0 &&
    trendValues.length === 0 &&
    progression.length === 0
  ) {
    return null;
  }

  const totalRatings = distribution.reduce((total, bucket) => total + bucket.amount, 0);
  const maxRatings = distribution.reduce((max, bucket) => Math.max(max, bucket.amount), 0);
  const sortedDistribution = [...distribution].sort((a, b) => a.score - b.score);
  const statusTotal = statuses.reduce((total, entry) => total + entry.amount, 0);
  const visibleStatuses = [...statuses]
    .filter((entry) => entry.amount > 0)
    .sort((a, b) => statusOrder(a.status) - statusOrder(b.status));
  const visibleRanks = [
    ...rankings.filter((rank) => rank.allTime),
    ...rankings.filter((rank) => !rank.allTime && rank.season),
    ...rankings.filter((rank) => !rank.allTime && !rank.season && rank.year),
  ].slice(0, 4);

  return (
    <div className="space-y-5">
      {hasMembers && (
        <dl className="grid grid-cols-2 gap-3 border-b border-border-soft pb-4">
          {media.popularity !== undefined && (
            <div>
              <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
                Members
              </dt>
              <dd className="mt-1 font-serif text-xl tabular-nums">
                {compactNumber.format(media.popularity)}
              </dd>
            </div>
          )}
          {media.favourites !== undefined && (
            <div>
              <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
                Favourites
              </dt>
              <dd className="mt-1 font-serif text-xl tabular-nums">
                {compactNumber.format(media.favourites)}
              </dd>
            </div>
          )}
          {media.weightedScore !== undefined && (
            <div>
              <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
                Weighted score
              </dt>
              <dd className="mt-1 font-serif text-xl tabular-nums">{media.weightedScore}</dd>
            </div>
          )}
        </dl>
      )}

      {trendValues.length > 1 && (
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
              30-day trend
            </p>
            <p className="font-mono text-[0.6875rem] tabular-nums text-muted-foreground">
              {compactNumber.format(trendValues.at(-1) ?? 0)}
            </p>
          </div>
          <TrendSparkline values={trendValues} />
        </div>
      )}

      {progression.length > 1 && kind === "anime" && (
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
              Score by episode
            </p>
            <p className="font-mono text-[0.6875rem] tabular-nums text-muted-foreground">
              {progression[0] ? progression[0].score.toFixed(1) : ""} →{" "}
              {progression.at(-1) ? progression.at(-1)?.score.toFixed(1) : ""}
            </p>
          </div>
          <ProgressionChart points={progression} />
        </div>
      )}

      {sortedDistribution.length > 0 && maxRatings > 0 && (
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
              Score distribution
            </p>
            <p className="font-mono text-[0.6875rem] tabular-nums text-muted-foreground">
              {compactNumber.format(totalRatings)}
            </p>
          </div>
          <div
            className="mt-2 flex h-24 items-end gap-1"
            role="img"
            aria-label={`Score distribution across ${compactNumber.format(totalRatings)} ratings`}
          >
            {sortedDistribution.map((bucket) => (
              <div
                key={bucket.score}
                className="flex h-full flex-1 items-end"
                title={`${bucket.score / 10}/10 — ${compactNumber.format(bucket.amount)} ratings`}
              >
                <div
                  aria-hidden="true"
                  className="w-full rounded-t-[1px] bg-signal/70 transition-colors hover:bg-signal"
                  style={{
                    height: `${
                      bucket.amount === 0 ? 0 : Math.max(2, (bucket.amount / maxRatings) * 100)
                    }%`,
                  }}
                />
              </div>
            ))}
          </div>
          <div className="mt-1 flex justify-between font-mono text-[0.625rem] tabular-nums text-muted-foreground">
            <span>1</span>
            <span>5</span>
            <span>10</span>
          </div>
        </div>
      )}

      {visibleRanks.length > 0 && (
        <div>
          <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
            Rankings
          </p>
          <ul className="mt-2 space-y-1.5">
            {visibleRanks.map((rank, index) => (
              <li
                key={`${rank.type}-${rank.allTime ? "all" : `${rank.year ?? ""}-${rank.season ?? ""}`}-${index}`}
                className="flex items-baseline justify-between gap-3"
                title={rank.context}
              >
                <span className="font-mono text-[0.75rem] uppercase tracking-[0.1em] text-muted-foreground">
                  {rankLabel(rank)}{" "}
                  <span className="text-muted-foreground/70">{rankScope(rank)}</span>
                </span>
                <span className="font-mono text-[0.8125rem] tabular-nums text-signal">
                  #{rank.rank}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {visibleStatuses.length > 0 && statusTotal > 0 && (
        <div>
          <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
            List status
          </p>
          <div
            className="mt-2 flex h-2 overflow-hidden rounded-full bg-surface-2"
            role="img"
            aria-label="Distribution of AniList list statuses"
          >
            {visibleStatuses.map((entry) => (
              <div
                key={entry.status}
                className={statusMeta(entry.status, kind).className}
                style={{ width: `${(entry.amount / statusTotal) * 100}%` }}
              />
            ))}
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-[0.6875rem] text-muted-foreground">
            {visibleStatuses.map((entry) => (
              <span key={entry.status} className="flex items-center gap-1.5">
                <span
                  className={`size-1.5 shrink-0 rounded-full ${statusMeta(entry.status, kind).className}`}
                />
                <span className="truncate">{statusMeta(entry.status, kind).label}</span>
                <span className="ml-auto tabular-nums text-foreground/70">
                  {Math.round((entry.amount / statusTotal) * 100)}%
                </span>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ProgressionChart({ points }: { points: { episode: number; score: number }[] }) {
  const scores = points.map((point) => point.score);
  const max = Math.max(...scores);
  const min = Math.min(...scores);
  const range = Math.max(1, max - min);
  const firstEpisode = points[0]?.episode ?? 0;
  const lastEpisode = points.at(-1)?.episode ?? firstEpisode;
  const episodeRange = Math.max(1, lastEpisode - firstEpisode);
  const polyline = points
    .map((point) => {
      const x = ((point.episode - firstEpisode) / episodeRange) * 100;
      const y = 36 - ((point.score - min) / range) * 32;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");

  return (
    <div>
      <svg
        viewBox="0 0 100 40"
        preserveAspectRatio="none"
        className="mt-2 h-16 w-full overflow-visible"
        role="img"
        aria-label={`Average score from episode ${firstEpisode} to ${lastEpisode}`}
      >
        <polyline
          points={polyline}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
          className="text-signal"
        />
      </svg>
      <div className="mt-1 flex justify-between font-mono text-[0.625rem] tabular-nums text-muted-foreground">
        <span>Ep {firstEpisode}</span>
        <span>Ep {lastEpisode}</span>
      </div>
    </div>
  );
}

function TrendSparkline({ values }: { values: number[] }) {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = Math.max(1, max - min);
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 100;
      const y = 30 - ((value - min) / range) * 26;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");

  return (
    <svg
      viewBox="0 0 100 32"
      preserveAspectRatio="none"
      className="mt-2 h-10 w-full overflow-visible"
      role="img"
      aria-label="Daily trending activity"
    >
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
        className="text-signal"
      />
    </svg>
  );
}

export function AnimeStatsSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
      </div>
      <Skeleton className="h-24" />
      <Skeleton className="h-20" />
    </div>
  );
}
