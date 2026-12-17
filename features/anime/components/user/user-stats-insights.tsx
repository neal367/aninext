import Link from "next/link";

import { MediaImage } from "@/components/ui/media-image";
import { formatCount } from "@/features/anime/lib/entity-format";
import { buildActivityGrid } from "@/features/anime/lib/user-activity";
import { genreHref, staffHref, studioHref, tagHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import type { UserFavouredAmount, UserStatsInsights } from "@/features/anime/types/anime";

export function StatsInsights({ stats }: { stats: UserStatsInsights }) {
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
            <p className="font-serif text-xl leading-tight">Activity</p>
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
          <div className="mt-2 flex items-center justify-end gap-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-muted-foreground">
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
                        href={studioHref(entry.value.id, entry.value.name)}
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

export function topAmounts<T>(
  entries: UserFavouredAmount<T>[],
  limit: number,
): UserFavouredAmount<T>[] {
  return [...entries]
    .filter((entry) => entry.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, limit);
}

export function AmountBars({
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

export function PeopleAmounts({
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
        {entries.map((entry) => {
          const image = entry.value.image.medium ?? entry.value.image.large;
          return (
            <li key={entry.value.id}>
              <Link
                href={staffHref(entry.value.id, entry.value.name.full)}
                className="group flex items-center gap-2.5 focus-ring"
              >
                <div className="relative size-9 shrink-0 overflow-hidden rounded-full bg-surface-2">
                  {image ? (
                    <MediaImage
                      src={image}
                      alt={entry.value.name.full}
                      fill
                      sizes="36px"
                      className="object-cover"
                    />
                  ) : (
                    <span className="flex size-full items-center justify-center font-mono text-[0.6875rem] text-muted-foreground">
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
          );
        })}
      </ul>
    </div>
  );
}

export const LEVEL_CLASSES = [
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
