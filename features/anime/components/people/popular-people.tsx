import { UsersIcon } from "lucide-react";
import Link from "next/link";

import { MediaImage } from "@/components/ui/media-image";
import { Skeleton } from "@/components/ui/skeleton";
import { SourceErrorPanel } from "@/components/ui/source-error";
import {
  getPopularCharacters,
  getPopularStaff,
  type PopularPeople,
} from "@/features/anime/anime-queries";
import { formatCount } from "@/features/anime/lib/entity-format";
import { safeRead } from "@/features/anime/lib/safe-read";
import { characterHref, staffHref } from "@/lib/routes";

import { EmptyState } from "../shared/empty-state";

import type { Route } from "next";

type PeopleKind = "characters" | "staff";

const KIND_META: Record<
  PeopleKind,
  { eyebrow: string; title: string; description: string; href: (id: number) => Route<string> }
> = {
  characters: {
    eyebrow: "Characters",
    title: "Most loved characters",
    description: "The characters AniList readers have favourited the most.",
    href: characterHref,
  },
  staff: {
    eyebrow: "Staff",
    title: "Most loved staff",
    description: "The writers, directors, and artists AniList readers favourite most.",
    href: staffHref,
  },
};

function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d+$/.test(raw)) return 1;
  return Math.min(20, Math.max(1, Number(raw)));
}

export async function PopularPeopleSection({
  kind,
  page,
}: {
  kind: PeopleKind;
  page: string | string[] | undefined;
}) {
  const safePage = parsePage(page);
  const result = await safeRead(() =>
    kind === "characters" ? getPopularCharacters(safePage) : getPopularStaff(safePage),
  );
  if ("error" in result) return <SourceErrorPanel info={result.error} />;

  return <PopularPeoplePage kind={kind} page={safePage} data={result.data} />;
}

function PopularPeoplePage({
  kind,
  page,
  data,
}: {
  kind: PeopleKind;
  page: number;
  data: PopularPeople;
}) {
  const meta = KIND_META[kind];
  const offset = (page - 1) * 50;

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 pb-16 pt-10 sm:px-7 lg:px-10">
      <header className="border-b border-border-soft pb-6">
        <p className="font-mono text-[0.8125rem] uppercase tracking-[0.16em] text-signal">
          {meta.eyebrow}
        </p>
        <h1 className="display mt-2 text-[clamp(2.8rem,7vw,5.4rem)]">{meta.title}</h1>
        <p className="mt-4 max-w-xl text-[0.95rem] leading-7 text-muted-foreground">
          {meta.description}
        </p>
      </header>

      {data.people.length === 0 ? (
        <div className="mt-10">
          <EmptyState icon={UsersIcon} title="No results" />
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-x-10 sm:grid-cols-2">
          {data.people.map((person, index) => (
            <Link
              key={person.id}
              href={meta.href(person.id)}
              className="group flex items-center gap-4 border-b border-border-soft py-3 focus-ring"
            >
              <span className="w-7 shrink-0 text-right font-serif text-lg italic tabular-nums text-muted-foreground">
                {offset + index + 1}
              </span>
              <div className="relative size-12 shrink-0 overflow-hidden rounded-full bg-surface-2">
                {person.image.medium ? (
                  <MediaImage
                    src={person.image.medium}
                    alt={person.name.full}
                    fill
                    sizes="48px"
                    className="object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
                  />
                ) : (
                  <span className="flex size-full items-center justify-center font-mono text-sm text-muted-foreground">
                    {person.name.full.charAt(0)}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="row-name transition-colors group-hover:text-signal">
                  {person.name.full}
                </p>
                <p className="row-sub">{person.name.native ?? meta.eyebrow}</p>
              </div>
              {person.favourites !== undefined && (
                <span className="shrink-0 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-muted-foreground">
                  {formatCount(person.favourites)} ♥
                </span>
              )}
            </Link>
          ))}
        </div>
      )}

      {data.pageInfo.hasNextPage && (
        <nav
          aria-label="Page navigation"
          className="mt-8 flex justify-end border-t border-border-soft pt-4"
        >
          <Link
            href={`/${kind === "characters" ? "character" : "staff"}/top?page=${page + 1}`}
            className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
          >
            Next page →
          </Link>
        </nav>
      )}
    </div>
  );
}

export function PopularPeopleSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 pb-16 pt-10 sm:px-7 lg:px-10">
      <div className="shimmer h-3 w-24 rounded-[2px]" />
      <div className="shimmer mt-3 h-14 w-2/3 rounded-[2px]" />
      <div className="shimmer mt-4 h-4 w-full max-w-xl rounded-[2px]" />
      <div className="mt-8 grid grid-cols-1 gap-x-10 sm:grid-cols-2">
        {Array.from({ length: 10 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 border-b border-border-soft py-3">
            <Skeleton className="h-5 w-7" />
            <Skeleton className="size-12 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-2/3" />
              <Skeleton className="h-2.5 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
