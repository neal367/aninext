import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { JsonLd } from "@/components/ui/json-ld";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getStudioProfile } from "@/features/anime/anime-queries";
import { formatCount } from "@/features/anime/lib/entity-format";
import { studioJsonLd } from "@/features/anime/lib/json-ld";
import { safeRead } from "@/features/anime/lib/safe-read";
import { STUDIO_SORT_TABS, studioPageHref, type StudioParams } from "@/features/anime/lib/studio";
import { cn } from "@/lib/utils";

import { EmptyState } from "../shared/empty-state";
import { SectionHeader } from "../shared/section-header";
import { EntityHero, EntityProfileSkeleton, EntityWorkRow } from "./entity-profile";

import type { StudioProfile as StudioProfileData } from "@/features/anime/types/anime";

export async function StudioProfileSection({
  id,
  params,
}: {
  id: number | null;
  params: StudioParams;
}) {
  if (id === null) notFound();

  const result = await safeRead(() => getStudioProfile(id, params));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  if (!result.data) notFound();

  return <StudioProfile studio={result.data} params={params} />;
}

export function StudioProfile({
  studio,
  params,
}: {
  studio: StudioProfileData;
  params: StudioParams;
}) {
  const favourites = formatCount(studio.favourites);
  const facts = [
    { label: "Type", value: studio.isAnimationStudio ? "Animation studio" : "Production company" },
    ...(favourites ? [{ label: "Favourites", value: favourites }] : []),
    { label: "Productions", value: formatCount(studio.productionPageInfo.total) ?? "0" },
  ];

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <JsonLd data={studioJsonLd(studio)} />
      <EntityHero kind="Studio" name={studio.name} facts={facts} siteUrl={studio.siteUrl} />

      <section className="mt-12" aria-label="Productions">
        <SectionHeader
          title="Productions"
          description={`${params.all ? "All credits" : "Main productions"} · sorted by ${
            STUDIO_SORT_TABS.find((tab) => tab.value === params.sort)?.label.toLowerCase() ??
            "popularity"
          }`}
        />

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div
            role="group"
            aria-label="Sort productions"
            className="inline-flex flex-wrap rounded-[2px] border border-border-soft p-0.5"
          >
            {STUDIO_SORT_TABS.map((tab) => (
              <Link
                key={tab.value}
                href={studioPageHref(studio.id, { ...params, sort: tab.value, page: 1 })}
                {...(params.sort === tab.value ? { "aria-current": "page" as const } : {})}
                className={cn(
                  "inline-flex min-h-8 items-center rounded-[2px] px-3 font-mono text-[0.6875rem] uppercase tracking-[0.12em] transition-colors focus-ring",
                  params.sort === tab.value
                    ? "bg-signal text-white"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </Link>
            ))}
          </div>

          <div
            role="group"
            aria-label="Studio credits"
            className="inline-flex rounded-[2px] border border-border-soft p-0.5"
          >
            {[
              { value: false, label: "Main productions" },
              { value: true, label: "All credits" },
            ].map((mode) => (
              <Link
                key={String(mode.value)}
                href={studioPageHref(studio.id, { ...params, all: mode.value, page: 1 })}
                {...(params.all === mode.value ? { "aria-current": "page" as const } : {})}
                className={cn(
                  "inline-flex min-h-8 items-center rounded-[2px] px-3 font-mono text-[0.6875rem] uppercase tracking-[0.12em] transition-colors focus-ring",
                  params.all === mode.value
                    ? "bg-signal text-white"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {mode.label}
              </Link>
            ))}
          </div>
        </div>

        {studio.productions.length > 0 ? (
          <div className="mt-4 divide-y divide-border-soft border-y border-border-soft">
            {studio.productions.map((edge) => (
              <EntityWorkRow
                key={edge.node.id}
                media={edge.node}
                meta={edge.isMainStudio ? "Main studio" : "Studio"}
              />
            ))}
          </div>
        ) : (
          <div className="mt-6">
            <EmptyState
              icon={SearchIcon}
              title="No productions"
              description="Try another sort or credits mode."
            />
          </div>
        )}

        <nav
          aria-label="Production pages"
          className="mt-6 flex items-center justify-between border-t border-border-soft pt-4 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
        >
          {params.page > 1 ? (
            <Link
              href={studioPageHref(studio.id, { ...params, page: params.page - 1 })}
              className="underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
            >
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span>Page {params.page}</span>
          {studio.productionPageInfo.hasNextPage ? (
            <Link
              href={studioPageHref(studio.id, { ...params, page: params.page + 1 })}
              className="underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
            >
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      </section>
    </div>
  );
}

export function StudioProfileSkeleton() {
  return <EntityProfileSkeleton />;
}
