import Link from "next/link";

import { MediaImage } from "@/components/ui/media-image";
import { Skeleton } from "@/components/ui/skeleton";
import { getUserInsights, getUserStatsInsights } from "@/features/anime/anime-queries";
import { formatCount } from "@/features/anime/lib/entity-format";
import { safeRead } from "@/features/anime/lib/safe-read";
import { buildActivityGrid } from "@/features/anime/lib/user-activity";
import { genreHref, staffHref, studioHref, tagHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { SectionHeader } from "../shared/section-header";

import type {
  UserFavouredAmount,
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

const LEVEL_CLASSES = [
  "bg-surface-2",
  "bg-signal/25",
  "bg-signal/25",
  "bg-signal/45",
  "bg-signal/45",
  "bg-signal/65",
  "bg-signal/65",
  "bg-signal/85",
  "bg-signal/85",
  "bg-signal",
] as const;

function StatsInsights({ stats }: { stats: UserStatsInsights }) {
  const grid = buildActivityGrid(stats.activityHistory);
  const genres = topAmounts(stats.favouredGenres, 8);
  const tags = topAmounts(stats.favouredTags, 8);
  const actors = topAmounts(stats.favouredActors, 5);
  const staff = topAmounts(stats.favouredStaff, 5);
  const studios = topAmounts(stats.favouredStudios, 5);

  return (
    <div className="mt-6 space-y-6">
      {grid.length > 0 && (
        <div className="rounded-[2px] border border-border-soft bg-surface-1/40 p-5">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-serif text-xl leading-none">Activity</p>
            <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
              Last 26 weeks
            </p>
          </div>
          <div className="mt-4 overflow-x-auto pb-1">
            <div
              className="flex w-max gap-[3px]"
              role="img"
              aria-label="Daily activity over the last 26 weeks"
            >
              {grid.map((column, ci) => (
                <div key={ci} className="flex flex-col gap-[3px]">
                  {column.map((cell) => (
                    <span
                      key={cell.day}
                      title={`${cell.day}: ${cell.amount}`}
                      className={cn(
                        "size-2.5 rounded-[2px]",
                        LEVEL_CLASSES[Math.min(9, Math.max(0, cell.level))],
                      )}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div className="mt-2 flex items-center justify-end gap-1.5 font-mono text-[0.625rem] uppercase tracking-[0.1em] text-muted-foreground">
            <span>Less</span>
            {LEVEL_CLASSES.filter((_, i) => i % 3 === 0 || i === 9).map((cls, i) => (
              <span key={i} className={cn("size-2.5 rounded-[2px]", cls)} />
            ))}
            <span>More</span>
          </div>
        </div>
      )}

      {(genres.length > 0 ||
        tags.length > 0 ||
        actors.length > 0 ||
        staff.length > 0 ||
        studios.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-[2px] border border-border-soft bg-surface-1/40 p-5">
            {genres.length > 0 && (
              <AmountBars
                title="Favoured genres"
                rows={genres.map((entry) => ({
                  label: entry.value,
                  amount: entry.amount,
                  href: genreHref(entry.value),
                }))}
              />
            )}
            {tags.length > 0 && (
              <div className={genres.length > 0 ? "mt-5 border-t border-border-soft pt-4" : ""}>
                <AmountBars
                  title="Favoured tags"
                  rows={tags.map((entry) => ({
                    label: entry.value.name,
                    amount: entry.amount,
                    href: tagHref(entry.value.name, "ANIME"),
                  }))}
                />
              </div>
            )}
          </div>
          <div className="rounded-[2px] border border-border-soft bg-surface-1/40 p-5">
            {actors.length > 0 && <PeopleAmounts title="Voice actors" entries={actors} />}
            {staff.length > 0 && (
              <div className={actors.length > 0 ? "mt-5 border-t border-border-soft pt-4" : ""}>
                <PeopleAmounts title="Staff" entries={staff} />
              </div>
            )}
            {studios.length > 0 && (
              <div
                className={
                  actors.length > 0 || staff.length > 0
                    ? "mt-5 border-t border-border-soft pt-4"
                    : ""
                }
              >
                <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
                  Studios
                </p>
                <ul className="mt-2 space-y-1.5">
                  {studios.map((entry) => (
                    <li key={entry.value.id}>
                      <Link
                        href={studioHref(entry.value.id)}
                        className="row-name block truncate transition-colors hover:text-signal focus-ring"
                      >
                        {entry.value.name}
                        <span className="ml-2 font-mono text-[0.6875rem] tabular-nums text-muted-foreground">
                          {formatCount(entry.amount)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function topAmounts<T>(entries: UserFavouredAmount<T>[], limit: number): UserFavouredAmount<T>[] {
  return [...entries]
    .filter((entry) => entry.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, limit);
}

function AmountBars({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; amount: number; href: ReturnType<typeof genreHref> }[];
}) {
  const max = rows[0]?.amount ?? 1;
  return (
    <div>
      <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
        {title}
      </p>
      <ul className="mt-2 space-y-1.5">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center gap-3">
            <Link
              href={row.href}
              className="w-28 shrink-0 truncate font-mono text-[0.6875rem] text-muted-foreground transition-colors hover:text-signal focus-ring"
            >
              {row.label}
            </Link>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
              <span
                className="block h-full rounded-full bg-signal/70"
                style={{ width: `${(row.amount / max) * 100}%` }}
              />
            </span>
            <span className="w-10 shrink-0 text-right font-mono text-[0.6875rem] tabular-nums text-foreground/70">
              {row.amount}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PeopleAmounts({
  title,
  entries,
}: {
  title: string;
  entries: UserFavouredAmount<UserStatsInsights["favouredActors"][number]["value"]>[];
}) {
  return (
    <div>
      <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
        {title}
      </p>
      <ul className="mt-2 space-y-1.5">
        {entries.map((entry) => (
          <li key={entry.value.id}>
            <Link
              href={staffHref(entry.value.id)}
              className="group flex items-center gap-2.5 focus-ring"
            >
              <div className="relative size-7 shrink-0 overflow-hidden rounded-full bg-surface-2">
                {entry.value.image.medium ? (
                  <MediaImage
                    src={entry.value.image.medium}
                    alt={entry.value.name.full}
                    fill
                    sizes="28px"
                    className="object-cover"
                  />
                ) : (
                  <span className="flex size-full items-center justify-center font-mono text-[0.625rem] text-muted-foreground">
                    {entry.value.name.full.charAt(0)}
                  </span>
                )}
              </div>
              <span className="row-name truncate transition-colors group-hover:text-signal">
                {entry.value.name.full}
              </span>
              <span className="ml-auto shrink-0 font-mono text-[0.6875rem] tabular-nums text-muted-foreground">
                {formatCount(entry.amount)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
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
                    style={{ width: `${(year.count / years[0]!.count) * 100}%` }}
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
