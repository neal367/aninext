import Link from "next/link";

import { AutoScrollList } from "@/components/ui/auto-scroll-list";
import { MediaImage } from "@/components/ui/media-image";
import { ScrollRail } from "@/components/ui/scroll-rail";
import { ViewAllLink } from "@/components/ui/view-all-link";
import { getMediaCover, getMediaMetaLine, getMediaTitle } from "@/features/anime/lib/media-helpers";
import { collectionHref, mediaHref } from "@/lib/routes";

import { MediaCard } from "../shared/media-card";
import { MediaScore } from "../shared/media-score";
import { PosterHero } from "../shared/poster-hero";
import { SectionHeader } from "../shared/section-header";

import type { Media } from "@/features/anime/types/anime";
import type { Route } from "next";

/** 01 — a large still plus a quiet, numbered ledger. */
export function TrendingIndex({ items }: { items: Media[] }) {
  "use memo";
  if (items.length === 0) return null;

  const lead = items[0];
  if (!lead) return null;
  const rest = items.slice(1);

  return (
    <section aria-labelledby="trending">
      <SectionHeader
        id="trending"
        index="01"
        title="Trending"
        action={<ViewAllLink href={collectionHref("trending")}>All trending</ViewAllLink>}
      />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
        <PosterHero
          media={lead}
          priority
          shareTransition
          showScore
          eyebrow="No. 01"
          sizes="(min-width: 1024px) 52vw, 100vw"
          titleClassName="mt-2 text-3xl leading-[1.02] tracking-[-0.03em] sm:text-4xl"
          className="min-h-[420px] lg:min-h-[560px]"
        />

        <AutoScrollList label="Trending titles" className="h-[420px] lg:h-[560px]">
          {rest.map((item, index) => {
            const title = getMediaTitle(item);
            const cover = getMediaCover(item, "medium");
            return (
              <li key={item.id}>
                <Link
                  href={mediaHref(item)}
                  transitionTypes={["nav-forward"]}
                  className="group flex items-center gap-4 rounded-[2px] px-1 py-4 focus-ring"
                >
                  <span className="w-6 shrink-0 font-mono text-[0.8125rem] tabular-nums text-muted-foreground">
                    {String(index + 2).padStart(2, "0")}
                  </span>
                  <span className="relative aspect-[2/3] w-11 shrink-0 overflow-hidden rounded-[2px] bg-surface-2">
                    {cover && (
                      <MediaImage
                        src={cover}
                        alt=""
                        fill
                        sizes="44px"
                        loading="lazy"
                        className="object-cover"
                      />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-serif text-base leading-snug text-foreground transition-colors group-hover:text-signal sm:text-lg">
                      {title}
                    </span>
                    <span className="mt-0.5 block font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground">
                      {getMediaMetaLine(item)}
                    </span>
                  </span>
                  {item.averageScore !== undefined && (
                    <MediaScore
                      score={item.averageScore}
                      className="shrink-0 text-xs text-muted-foreground"
                    />
                  )}
                </Link>
              </li>
            );
          })}
        </AutoScrollList>
      </div>
    </section>
  );
}

/** 02 — one highlight poster beside a horizontally looping season rail. */
export function SeasonMosaic({
  title,
  href,
  items,
  id = "season",
  index = "02",
  actionLabel = "Full season",
}: {
  title: string;
  href: Route<string>;
  items: Media[];
  id?: string | undefined;
  index?: string | undefined;
  actionLabel?: string | undefined;
}) {
  "use memo";
  if (items.length === 0) return null;

  const [lead, ...rest] = items;
  if (!lead) return null;

  return (
    <section aria-labelledby={id}>
      <SectionHeader
        id={id}
        index={index}
        title={title}
        action={<ViewAllLink href={href}>{actionLabel}</ViewAllLink>}
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1.38fr)] lg:items-stretch lg:gap-8">
        <PosterHero
          media={lead}
          sizes="(min-width: 1024px) 44vw, 100vw"
          titleClassName="text-2xl leading-[1.05] tracking-[-0.03em] sm:text-3xl"
          className="aspect-[16/9] sm:aspect-[21/9] lg:aspect-auto lg:min-h-[440px]"
        />

        <ScrollRail label={`${title} titles`} autoLoop className="self-center">
          {rest.slice(0, 9).map((item) => (
            <div
              key={item.id}
              className="w-[42vw] max-w-[196px] shrink-0 snap-start sm:w-48 lg:w-52"
            >
              <MediaCard
                media={item}
                viewTransition
                sizes="(min-width: 1024px) 208px, (min-width: 640px) 192px, 42vw"
              />
            </div>
          ))}
        </ScrollRail>
      </div>
    </section>
  );
}

/** 05 — a horizontal poster rail for visual browsing. */
export function PosterRail({
  title,
  href,
  items,
  id,
  index,
  actionLabel,
}: {
  title: string;
  href: Route<string>;
  items: Media[];
  id: string;
  index: string;
  actionLabel: string;
}) {
  "use memo";
  if (items.length === 0) return null;

  return (
    <section aria-labelledby={id}>
      <SectionHeader
        id={id}
        index={index}
        title={title}
        action={<ViewAllLink href={href}>{actionLabel}</ViewAllLink>}
      />
      <ScrollRail label={`${title} titles`} bleed autoLoop>
        {items.map((item) => (
          <div key={item.id} className="w-[42vw] max-w-[196px] shrink-0 snap-start sm:w-48 lg:w-52">
            <MediaCard
              media={item}
              viewTransition
              sizes="(min-width: 1024px) 208px, (min-width: 640px) 192px, 42vw"
            />
          </div>
        ))}
      </ScrollRail>
    </section>
  );
}
