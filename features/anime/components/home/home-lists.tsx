import { ArrowUpRightIcon } from "lucide-react";
import Link from "next/link";

import { MediaImage } from "@/components/ui/media-image";
import { ScrollRail } from "@/components/ui/scroll-rail";
import { ViewAllLink } from "@/components/ui/view-all-link";
import { getMediaCover, getMediaMetaLine, getMediaTitle } from "@/features/anime/lib/media-helpers";
import { collectionHref, mediaHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { MediaScore } from "../shared/media-score";
import { SectionHeader } from "../shared/section-header";

import type { Media } from "@/features/anime/types/anime";
import type { Route } from "next";

/** 04 — a ranked cover ledger, compact and editorial. */
export function RankingList({
  title,
  href,
  items,
}: {
  title: string;
  href: Route<string>;
  items: Media[];
}) {
  "use memo";
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="ranking">
      <SectionHeader
        id="ranking"
        index="04"
        title={title}
        action={<ViewAllLink href={href}>Full ranking</ViewAllLink>}
      />
      <ol className="grid grid-cols-1 gap-x-10 md:grid-cols-2">
        {items.slice(0, 10).map((item, index) => {
          const itemTitle = getMediaTitle(item);
          const cover = getMediaCover(item, "medium");
          return (
            <li key={item.id}>
              <Link
                href={mediaHref(item)}
                transitionTypes={["nav-forward"]}
                className="group flex items-center gap-4 rounded-[2px] px-2 py-3 transition-colors hover:bg-surface-1/40 focus-ring"
              >
                <span
                  className={cn(
                    "w-7 shrink-0 text-right font-mono text-[0.8125rem] tabular-nums",
                    index < 3 ? "text-signal" : "text-muted-foreground",
                  )}
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="relative aspect-[2/3] w-10 shrink-0 overflow-hidden rounded-[2px] bg-surface-2">
                  {cover && (
                    <MediaImage
                      src={cover}
                      alt=""
                      fill
                      sizes="40px"
                      loading="lazy"
                      className="object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
                    />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-serif text-base leading-snug text-foreground transition-colors group-hover:text-signal sm:text-lg">
                    {itemTitle}
                  </span>
                  <span className="mt-0.5 block font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground">
                    {getMediaMetaLine(item)}
                  </span>
                </span>
                {item.averageScore !== undefined && (
                  <MediaScore score={item.averageScore} className="shrink-0 text-xs" />
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** 06 — wide, cinematic anticipation cards in a horizontal rail. */
export function UpcomingRail({
  title,
  href,
  items,
}: {
  title: string;
  href: Route<string>;
  items: Media[];
}) {
  "use memo";
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="upcoming" className="rounded-[3px] bg-surface-1/40 p-5 sm:p-7">
      <SectionHeader
        id="upcoming"
        index="06"
        title={title}
        action={<ViewAllLink href={href}>All upcoming</ViewAllLink>}
      />
      <ScrollRail label={`${title} titles`} autoLoop>
        {items.map((item) => (
          <div
            key={item.id}
            className="w-[70vw] max-w-[320px] shrink-0 snap-start sm:w-[54vw] sm:max-w-[440px] lg:w-[360px] lg:max-w-none xl:w-[400px]"
          >
            <UpcomingCard item={item} />
          </div>
        ))}
      </ScrollRail>
    </section>
  );
}

function UpcomingCard({ item }: { item: Media }) {
  const itemTitle = getMediaTitle(item);
  const banner = item.bannerImage;
  const cover = getMediaCover(item, "extraLarge");
  return (
    <Link
      href={mediaHref(item)}
      transitionTypes={["nav-forward"]}
      className="group relative block aspect-[16/10] overflow-hidden rounded-[3px] bg-surface-1 focus-ring-wide"
    >
      {banner ? (
        <MediaImage
          src={banner}
          alt={itemTitle}
          fill
          sizes="(min-width: 1280px) 400px, (min-width: 1024px) 360px, (min-width: 640px) 54vw, 70vw"
          loading="lazy"
          className="object-cover object-[50%_28%] transition-transform duration-[1000ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04] motion-reduce:transform-none"
        />
      ) : cover ? (
        <>
          <MediaImage
            src={cover}
            alt=""
            fill
            sizes="(min-width: 1280px) 400px, (min-width: 1024px) 360px, (min-width: 640px) 54vw, 70vw"
            loading="lazy"
            className="scale-110 object-cover opacity-40 blur-2xl"
          />
          <div className="absolute inset-0 flex items-center justify-center pb-10">
            <div className="relative aspect-[2/3] h-[70%] overflow-hidden rounded-[2px] shadow-[0_18px_36px_-14px_rgba(0,0,0,0.9)]">
              <MediaImage
                src={cover}
                alt={itemTitle}
                fill
                sizes="120px"
                loading="lazy"
                className="object-cover"
              />
            </div>
          </div>
        </>
      ) : null}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-4">
        <p className="font-mono text-[0.75rem] uppercase tracking-[0.16em] text-white/75">
          {item.seasonYear ?? "TBA"}
        </p>
        <h3 className="mt-1 line-clamp-2 font-serif text-lg leading-[1.15] tracking-[-0.02em] text-white">
          {itemTitle}
        </h3>
      </div>
    </Link>
  );
}

/** 08 — an index, not a marketing panel. */
export function GenreIndex({ genres }: { genres: string[] }) {
  "use memo";
  if (genres.length === 0) return null;

  return (
    <section aria-labelledby="genres">
      <SectionHeader id="genres" index="08" title="By mood" />
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {genres.map((genre) => (
          <Link
            key={genre}
            href={
              `${collectionHref("trending")}?genre=${encodeURIComponent(genre)}` as Route<string>
            }
            className="group inline-flex items-center gap-1.5 font-serif text-lg text-muted-foreground transition-colors hover:text-foreground sm:text-xl"
          >
            {genre}
            <ArrowUpRightIcon className="size-3 text-signal opacity-0 transition-opacity group-hover:opacity-100" />
          </Link>
        ))}
      </div>
    </section>
  );
}

export function HomeSectionSkeleton({
  kind = "row",
}: {
  kind?: "row" | "mosaic" | "list" | "posters" | "wide" | "reviews" | "genres";
}) {
  if (kind === "mosaic") {
    return (
      <section>
        <SectionHeaderSkeleton widthClassName="w-56" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1.38fr)] lg:items-stretch lg:gap-8">
          <div className="shimmer aspect-[16/9] rounded-[3px] sm:aspect-[21/9] lg:aspect-auto lg:min-h-[440px]" />
          <div className="flex gap-4 self-center overflow-hidden sm:gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="w-[42vw] max-w-[196px] shrink-0 sm:w-48 lg:w-52">
                <div className="shimmer aspect-[2/3] rounded-[3px]" />
                <div className="shimmer mt-2.5 h-4 w-4/5 rounded-[2px]" />
                <div className="shimmer mt-2 h-3 w-1/2 rounded-[2px]" />
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (kind === "list") {
    return (
      <section>
        <SectionHeaderSkeleton widthClassName="w-56" />
        <div className="grid grid-cols-1 gap-x-10 md:grid-cols-2">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 py-3">
              <div className="shimmer h-4 w-6 shrink-0 rounded-[2px]" />
              <div className="shimmer aspect-[2/3] w-10 shrink-0 rounded-[2px]" />
              <div className="flex-1 space-y-2">
                <div className="shimmer h-4 w-4/5 rounded-[2px]" />
                <div className="shimmer h-2.5 w-1/2 rounded-[2px]" />
              </div>
              <div className="shimmer h-3 w-8 shrink-0 rounded-[2px]" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (kind === "posters") {
    return (
      <section>
        <SectionHeaderSkeleton widthClassName="w-56" />
        <div className="-mx-4 flex gap-4 overflow-hidden px-4 sm:-mx-7 sm:gap-5 sm:px-7 lg:-mx-10 lg:px-10">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="w-[42vw] max-w-[196px] shrink-0 sm:w-48 lg:w-52">
              <div className="shimmer aspect-[2/3] rounded-[3px]" />
              <div className="shimmer mt-2.5 h-4 w-4/5 rounded-[2px]" />
              <div className="shimmer mt-2 h-3 w-1/2 rounded-[2px]" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (kind === "wide") {
    return (
      <section className="rounded-[3px] bg-surface-1/40 p-5 sm:p-7">
        <SectionHeaderSkeleton widthClassName="w-48" />
        <div className="flex gap-4 overflow-hidden sm:gap-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="w-[70vw] max-w-[320px] shrink-0 sm:w-[54vw] sm:max-w-[440px] lg:w-[360px] lg:max-w-none xl:w-[400px]"
            >
              <div className="shimmer aspect-[16/10] rounded-[3px]" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (kind === "reviews") {
    return (
      <section>
        <SectionHeaderSkeleton widthClassName="w-64" />
        <div className="-mx-4 flex gap-4 overflow-hidden px-4 sm:-mx-7 sm:gap-5 sm:px-7 lg:-mx-10 lg:px-10">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-52 w-[86vw] max-w-[460px] shrink-0 rounded-[3px] shimmer sm:w-[58vw] lg:w-[420px]"
            />
          ))}
        </div>
      </section>
    );
  }

  if (kind === "genres") {
    return (
      <section>
        <SectionHeaderSkeleton widthClassName="w-36" />
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="shimmer h-6 rounded-[2px]"
              style={{ width: `${64 + ((i * 23) % 56)}px` }}
            />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section>
      <SectionHeaderSkeleton widthClassName="w-52" />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div className="shimmer min-h-[420px] rounded-[3px] lg:min-h-[560px]" />
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="shimmer h-16 rounded-[2px]" />
          ))}
        </div>
      </div>
    </section>
  );
}

/** The title bar every section opens with, skeleton edition. */
export function SectionHeaderSkeleton({ widthClassName }: { widthClassName: string }) {
  return (
    <div className="mb-6">
      <div className={`shimmer h-9 ${widthClassName} rounded-[2px]`} />
    </div>
  );
}
