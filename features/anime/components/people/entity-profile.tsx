import { ExternalLinkIcon } from "lucide-react";
import Link from "next/link";
import { ViewTransition } from "react";

import { MediaImage } from "@/components/ui/media-image";
import { Skeleton } from "@/components/ui/skeleton";
import { formatFormat } from "@/features/anime/lib/labels";
import { getCover, getTitle, isSafeExternalUrl } from "@/features/anime/lib/media-helpers";
import { mediaHref } from "@/lib/routes";

import { MediaScore } from "../shared/media-score";
import { SectionHeader } from "../shared/section-header";

import type { EntityMedia } from "@/features/anime/types/anime";

/**
 * Shared profile hero for staff, characters and studios.
 *
 * The portrait is optional: studios have no artwork, so the same layout falls
 * back to a typographic block instead of inventing an image.
 */
export function EntityHero({
  kind,
  name,
  nativeName,
  alternativeNames,
  image,
  description,
  facts,
  siteUrl,
  transitionName,
}: {
  kind: string;
  name: string;
  nativeName?: string | undefined;
  alternativeNames?: string[] | undefined;
  image?: string | undefined;
  description?: string | undefined;
  facts: { label: string; value: string }[];
  siteUrl?: string | undefined;
  /** Shared view-transition name matching the source portrait row. */
  transitionName?: string | undefined;
}) {
  const safeSite = isSafeExternalUrl(siteUrl) ? siteUrl : undefined;

  return (
    <section className="relative overflow-hidden rounded-[3px] border border-border-soft/70 bg-surface-1/20">
      {image && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <MediaImage
            src={image}
            alt=""
            fill
            loading="eager"
            sizes="100vw"
            className="scale-110 object-cover opacity-30 blur-3xl saturate-150"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-background/35" />
        </div>
      )}
      <div className="relative grid grid-cols-1 gap-6 p-5 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-8 sm:p-8 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-12 lg:p-10">
        <div className="relative mx-auto aspect-[3/4] w-40 overflow-hidden rounded-[3px] bg-surface-2 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)] ring-1 ring-white/10 sm:mx-0 sm:w-full">
          {image ? (
            transitionName ? (
              <ViewTransition name={transitionName} share="morph" default="none">
                <MediaImage
                  src={image}
                  alt={name}
                  fill
                  priority
                  sizes="(min-width: 1024px) 260px, 180px"
                  className="object-cover object-[50%_18%]"
                />
              </ViewTransition>
            ) : (
              <MediaImage
                src={image}
                alt={name}
                fill
                priority
                sizes="(min-width: 1024px) 260px, 180px"
                className="object-cover object-[50%_18%]"
              />
            )
          ) : (
            <div
              aria-hidden="true"
              className="flex h-full flex-col items-center justify-center gap-2 border border-border-soft bg-[radial-gradient(circle_at_30%_20%,var(--surface-3),var(--surface-1)_68%)]"
            >
              <span className="font-serif text-6xl leading-none text-foreground/75">
                {name.charAt(0).toUpperCase()}
              </span>
              <span className="font-mono text-[0.6875rem] uppercase tracking-[0.18em] text-muted-foreground">
                {kind}
              </span>
            </div>
          )}
        </div>

        <div className="relative flex min-w-0 flex-col justify-end">
          <p className="font-mono text-[0.75rem] uppercase tracking-[0.16em] text-signal">{kind}</p>
          <h1 className="display-tight mt-2 text-[clamp(2.4rem,6vw,4rem)]">{name}</h1>
          {nativeName && (
            <p className="mt-1.5 font-mono text-[0.875rem] text-muted-foreground">{nativeName}</p>
          )}
          {alternativeNames && alternativeNames.length > 0 && (
            <p className="mt-2 text-[0.875rem] leading-6 text-muted-foreground/80">
              Also known as {alternativeNames.slice(0, 4).join(" · ")}
            </p>
          )}
          {description && (
            <p className="mt-4 line-clamp-4 max-w-3xl text-[0.95rem] leading-7 text-pretty text-muted-foreground">
              {description}
            </p>
          )}

          {facts.length > 0 && (
            <dl className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {facts.map((fact) => (
                <div
                  key={fact.label}
                  className="rounded-[2px] border border-border-soft/60 bg-background/40 px-3 py-2.5"
                >
                  <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
                    {fact.label}
                  </dt>
                  <dd className="mt-1 text-[0.875rem] leading-5 text-foreground/90">
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {safeSite && (
            <div className="mt-5">
              <a
                href={safeSite}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center gap-2 rounded-[2px] border border-border-soft px-3 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:border-signal/60 hover:text-foreground focus-ring"
              >
                <ExternalLinkIcon className="size-3" /> AniList profile
              </a>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function EntityWorkRow({ media, meta }: { media: EntityMedia; meta?: string | undefined }) {
  const title = getTitle(media.title);
  const cover = getCover(media.coverImage, "medium");
  const line = [meta, media.format ? formatFormat(media.format) : undefined, media.seasonYear]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link
      href={mediaHref(media)}
      transitionTypes={["nav-forward"]}
      className="group flex min-h-14 items-center gap-3 py-3 focus-ring"
    >
      <div className="relative h-14 w-10 shrink-0 overflow-hidden rounded-[2px] bg-surface-2">
        {cover ? (
          <MediaImage
            src={cover}
            alt={title}
            fill
            sizes="40px"
            className="object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
          />
        ) : (
          <div className="flex h-full items-center justify-center p-1 text-center font-mono text-[0.6875rem] uppercase text-muted-foreground">
            {title}
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="row-title">{title}</p>
        {line && <p className="row-sub">{line}</p>}
      </div>
      {media.averageScore !== undefined && (
        <MediaScore score={media.averageScore} className="text-[0.8125rem]" />
      )}
    </Link>
  );
}

export function EntityWorks<T extends { node: EntityMedia }>({
  title,
  items,
  meta,
  columns = false,
}: {
  title: string;
  items: T[];
  meta: (item: T) => string | undefined;
  columns?: boolean;
}) {
  if (items.length === 0) return null;

  return (
    <section aria-label={title}>
      <SectionHeader title={title} />
      {columns ? (
        <div className="grid grid-cols-1 gap-x-10 lg:grid-cols-2">
          {items.map((item, index) => (
            <div
              key={`${item.node.id}-${index}`}
              className="rounded-[2px] transition-colors hover:bg-surface-1/40"
            >
              <EntityWorkRow media={item.node} meta={meta(item)} />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-0.5">
          {items.map((item, index) => (
            <EntityWorkRow key={`${item.node.id}-${index}`} media={item.node} meta={meta(item)} />
          ))}
        </div>
      )}
    </section>
  );
}

export function EntityProfileSkeleton({ credits }: { credits?: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="grid grid-cols-1 gap-6 rounded-[3px] border border-border-soft/70 bg-surface-1/20 p-5 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-8 sm:p-8 lg:grid-cols-[260px_minmax(0,1fr)] lg:p-10">
        <div className="shimmer mx-auto aspect-[3/4] w-40 rounded-[3px] sm:mx-0 sm:w-full" />
        <div className="self-end space-y-4">
          <div className="shimmer h-4 w-20 rounded-[2px]" />
          <div className="shimmer h-12 w-3/4 rounded-[2px]" />
          <div className="shimmer h-4 w-1/2 rounded-[2px]" />
          <div className="shimmer h-16 w-full rounded-[2px]" />
        </div>
      </div>
      {credits ?? (
        <div className="mt-8 rounded-[3px] border border-border-soft/70 bg-surface-1/15 p-5 sm:p-7">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {Array.from({ length: 2 }).map((_, index) => (
              <div key={index} className="space-y-4">
                <div className="shimmer h-8 w-40 rounded-[2px]" />
                <div className="space-y-3">
                  {Array.from({ length: 6 }).map((__, row) => (
                    <div key={row} className="flex items-center gap-3">
                      <Skeleton className="h-14 w-10" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-3 w-3/4" />
                        <Skeleton className="h-2.5 w-1/2" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
