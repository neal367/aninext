import { Building2Icon } from "lucide-react";
import Link from "next/link";

import { Crossfade } from "@/components/ui/crossfade";
import { Skeleton } from "@/components/ui/skeleton";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getPopularStudios, type PopularStudios } from "@/features/anime/anime-queries";
import { formatCount } from "@/features/anime/lib/entity-format";
import { safeRead } from "@/features/anime/lib/safe-read";
import { parsePageParam } from "@/lib/page-params";
import { studioHref } from "@/lib/routes";

import { EmptyState } from "../shared/empty-state";

export async function PopularStudiosSection({ page }: { page: string | string[] | undefined }) {
  const safePage = parsePageParam(page, 20);
  const result = await safeRead(() => getPopularStudios(safePage));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;

  return <PopularStudiosPage page={safePage} data={result.data} />;
}

function PopularStudiosPage({ page, data }: { page: number; data: PopularStudios }) {
  const offset = (page - 1) * 50;

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <header className="pb-4">
        <h1 className="display text-[clamp(2.4rem,6vw,4rem)]">Most loved studios</h1>
        <p className="mt-4 max-w-xl text-[0.95rem] leading-7 text-pretty text-muted-foreground">
          The studios AniList readers have favourited the most.
        </p>
      </header>

      <Crossfade key={page} name="popular-studios">
        {data.studios.length === 0 ? (
          <div className="mt-10">
            <EmptyState icon={Building2Icon} title="No results" />
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-x-10 sm:grid-cols-2">
            {data.studios.map((studio, index) => (
              <Link
                key={studio.id}
                href={studioHref(studio.id, studio.name)}
                transitionTypes={["nav-forward"]}
                className="group flex items-center gap-4 rounded-[2px] px-1.5 py-3 transition-colors hover:bg-surface-1/40 focus-ring"
              >
                <span className="w-7 shrink-0 text-right font-serif text-lg tabular-nums text-muted-foreground">
                  {offset + index + 1}
                </span>
                <div className="flex size-12 shrink-0 items-center justify-center rounded-[2px] bg-surface-2 font-serif text-lg text-muted-foreground">
                  {studio.name.charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="row-name transition-colors group-hover:text-signal">
                    {studio.name}
                  </p>
                  <p className="row-sub">
                    {studio.isAnimationStudio ? "Animation studio" : "Production company"}
                  </p>
                </div>
                {studio.favourites !== undefined && (
                  <span className="shrink-0 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-muted-foreground">
                    {formatCount(studio.favourites)} ♥
                  </span>
                )}
              </Link>
            ))}
          </div>
        )}

        {(page > 1 || data.pageInfo.hasNextPage) && (
          <nav
            aria-label="Page navigation"
            className="mt-8 flex items-center justify-between pt-4 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
          >
            {page > 1 ? (
              <Link
                href={`/studio/top${page > 2 ? `?page=${page - 1}` : ""}`}
                transitionTypes={["nav-back"]}
                className="inline-flex min-h-9 items-center underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
              >
                ← Previous
              </Link>
            ) : (
              <span />
            )}
            <span>Page {page}</span>
            {data.pageInfo.hasNextPage ? (
              <Link
                href={`/studio/top?page=${page + 1}`}
                transitionTypes={["nav-forward"]}
                className="inline-flex min-h-9 items-center underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
              >
                Next →
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </Crossfade>
    </div>
  );
}

export function PopularStudiosSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="pb-4">
        <div className="shimmer h-14 w-2/3 rounded-[2px]" />
        <div className="shimmer mt-4 h-4 w-full max-w-xl rounded-[2px]" />
      </div>
      <div className="mt-8 grid grid-cols-1 gap-x-10 sm:grid-cols-2">
        {Array.from({ length: 50 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 border-b border-border-soft py-3">
            <Skeleton className="h-5 w-7" />
            <Skeleton className="size-12 rounded-[2px]" />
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
