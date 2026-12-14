import { Skeleton } from "@/components/ui/skeleton";
import { getUserInsights, getUserStatsInsights } from "@/features/anime/anime-queries";
import { safeRead } from "@/features/anime/lib/safe-read";

import { SectionHeader } from "../shared/section-header";
import {
  StatsInsights,
  topAmounts,
  AmountBars,
  PeopleAmounts,
  LEVEL_CLASSES,
} from "./user-stats-insights";

import type {
  UserInsights,
  UserReleaseYearStat,
  UserStatsInsights,
} from "@/features/anime/types/anime";

const STATUS_META: Record<string, { anime: string; manga: string; className: string }> = {
  CURRENT: { anime: "Watching", manga: "Reading", className: "bg-signal" },
  REPEATING: { anime: "Rewatching", manga: "Rereading", className: "bg-signal/60" },
  PLANNING: { anime: "Planning", manga: "Planning", className: "bg-foreground/35" },
  COMPLETED: { anime: "Completed", manga: "Completed", className: "bg-foreground/70" },
  PAUSED: { anime: "Paused", manga: "Paused", className: "bg-muted-foreground/60" },
  DROPPED: { anime: "Dropped", manga: "Dropped", className: "bg-muted-foreground/35" },
};

const STATUS_ORDER = ["CURRENT", "REPEATING", "PLANNING", "COMPLETED", "PAUSED", "DROPPED"];

function statusMeta(status: string) {
  return (
    STATUS_META[status] ?? {
      anime: status,
      manga: status,
      className: "bg-foreground/50",
    }
  );
}

function statusOrder(status: string): number {
  const index = STATUS_ORDER.indexOf(status);
  return index === -1 ? STATUS_ORDER.length : index;
}

export async function UserInsightsSection({ name }: { name: string }) {
  const [result, statsResult] = await Promise.all([
    safeRead(() => getUserInsights(name)),
    safeRead(() => getUserStatsInsights(name)),
  ]);
  if ("error" in result || !result.data) return null;

  return (
    <ProfileInsights
      insights={result.data}
      stats={"data" in statsResult ? statsResult.data : null}
    />
  );
}

function ProfileInsights({
  insights,
  stats,
}: {
  insights: UserInsights;
  stats: UserStatsInsights | null;
}) {
  const hasContent =
    insights.anime.statuses.length > 0 ||
    insights.anime.releaseYears.length > 0 ||
    insights.manga.statuses.length > 0 ||
    insights.manga.releaseYears.length > 0;
  const hasStats = Boolean(
    stats &&
    (stats.activityHistory.length > 0 ||
      stats.favouredGenres.length > 0 ||
      stats.favouredTags.length > 0 ||
      stats.favouredActors.length > 0 ||
      stats.favouredStaff.length > 0 ||
      stats.favouredStudios.length > 0),
  );
  if (!hasContent && !hasStats) return null;

  return (
    <section aria-label="Insights" className="rule pt-12">
      <SectionHeader title="Insights" />
      {hasContent && (
        <div className="grid gap-6 lg:grid-cols-2">
          <InsightCard title="Anime" kind="anime" bucket={insights.anime} />
          <InsightCard title="Manga" kind="manga" bucket={insights.manga} />
        </div>
      )}
      {stats && <StatsInsights stats={stats} />}
    </section>
  );
}

function InsightCard({
  title,
  kind,
  bucket,
}: {
  title: string;
  kind: "anime" | "manga";
  bucket: UserInsights["anime"];
}) {
  const statuses = [...bucket.statuses]
    .filter((entry) => entry.count > 0)
    .sort((a, b) => statusOrder(a.status) - statusOrder(b.status));
  const total = statuses.reduce((sum, entry) => sum + entry.count, 0);
  const years = topReleaseYears(bucket.releaseYears);
  const maxYearCount = years[0]?.count ?? 1;

  if (statuses.length === 0 && years.length === 0) return null;

  return (
    <div className="rounded-[2px] border border-border-soft bg-surface-1/40 p-5">
      <p className="font-serif text-xl leading-none">{title}</p>

      {statuses.length > 0 && total > 0 && (
        <div className="mt-4">
          <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
            List status
          </p>
          <div
            className="mt-2 flex h-2 overflow-hidden rounded-full bg-surface-2"
            role="img"
            aria-label={`${title} list status distribution`}
          >
            {statuses.map((entry) => (
              <div
                key={entry.status}
                className={statusMeta(entry.status).className}
                style={{ width: `${(entry.count / total) * 100}%` }}
              />
            ))}
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-[0.6875rem] text-muted-foreground">
            {statuses.map((entry) => (
              <span key={entry.status} className="flex items-center gap-1.5">
                <span
                  className={`size-1.5 shrink-0 rounded-full ${statusMeta(entry.status).className}`}
                />
                <span className="truncate">{statusMeta(entry.status)[kind]}</span>
                <span className="ml-auto tabular-nums text-foreground/70">
                  {Math.round((entry.count / total) * 100)}%
                </span>
              </span>
            ))}
          </div>
        </div>
      )}

      {years.length > 0 && (
        <div className="mt-5 border-t border-border-soft pt-4">
          <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
            Release years
          </p>
          <ul className="mt-2 space-y-1.5">
            {years.map((year) => (
              <li key={year.releaseYear} className="flex items-center gap-3">
                <span className="w-10 shrink-0 font-mono text-[0.6875rem] tabular-nums text-muted-foreground">
                  {year.releaseYear}
                </span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                  <span
                    className="block h-full rounded-full bg-signal/70"
                    style={{ width: `${(year.count / maxYearCount) * 100}%` }}
                  />
                </span>
                <span className="w-10 shrink-0 text-right font-mono text-[0.6875rem] tabular-nums text-foreground/70">
                  {year.count}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function topReleaseYears(years: UserReleaseYearStat[]): UserReleaseYearStat[] {
  return [...years]
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count || b.releaseYear - a.releaseYear)
    .slice(0, 6);
}

export function UserInsightsSkeleton() {
  return (
    <section aria-label="Insights" className="rule pt-12">
      <div className="mb-6 border-b border-border-soft pb-4">
        <div className="shimmer h-8 w-32 rounded-[2px]" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-56" />
        <Skeleton className="h-56" />
      </div>
    </section>
  );
}
