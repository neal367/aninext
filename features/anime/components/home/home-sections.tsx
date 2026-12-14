import { ArrowUpRightIcon } from "lucide-react";
import Link from "next/link";

import { MediaImage } from "@/components/ui/media-image";
import { ViewAllLink } from "@/components/ui/view-all-link";
import { getMediaCover, getMediaMetaLine, getMediaTitle } from "@/features/anime/lib/media-helpers";
import { mediaHref } from "@/lib/routes";

import { ReviewCard } from "../community/review-card";
import { MediaCard } from "../shared/media-card";
import { MediaScore } from "../shared/media-score";
import { PosterHero } from "../shared/poster-hero";
import { SectionHeader } from "../shared/section-header";

import type { Media, Review } from "@/features/anime/types/anime";
import type { Route } from "next";

/** 01 — a large still plus a quiet, numbered ledger. */
export function TrendingIndex({ items }: { items: Media[] }) {
  "use memo";
  if (items.length === 0) return null;

  const lead = items[0];
  if (!lead) return null;
  const rest = items.slice(1, 7);

  return (
    <section aria-labelledby="trending">
      <SectionHeader
        id="trending"
        index="01"
        title="Trending"
        action={<ViewAllLink href="/anime/trending">All trending</ViewAllLink>}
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

        <ol className="divide-y divide-border-soft border-t border-border-soft">
          {rest.map((item, index) => {
            const title = getMediaTitle(item);
            const cover = getMediaCover(item, "medium");
            return (
              <li key={item.id}>
                <Link
                  href={mediaHref(item)}
                  className="group flex items-center gap-4 py-4 focus-ring"
                >
                  <span className="w-6 shrink-0 font-mono text-[0.8125rem] tabular-nums text-muted-foreground">
                    {String(index + 2).padStart(2, "0")}
                  </span>
                  <span className="relative aspect-[2/3] w-9 shrink-0 overflow-hidden rounded-[2px] bg-surface-2">
                    {cover && (
                      <MediaImage
                        src={cover}
                        alt=""
                        fill
                        sizes="36px"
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
        </ol>
      </div>
    </section>
  );
}

/** 02 — one large poster and four quiet covers. */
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
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-5">
        <PosterHero
          media={lead}
          sizes="(min-width: 640px) 42vw, 100vw"
          titleClassName="text-2xl leading-[1.05] tracking-[-0.03em] sm:text-3xl"
          className="col-span-2 row-span-2 aspect-[4/5] sm:aspect-auto sm:min-h-[560px]"
        />

        {rest.slice(0, 4).map((item) => (
          <MediaCard key={item.id} media={item} coverTier="extraLarge" />
        ))}
      </div>
    </section>
  );
}

/** 04 — a ranked ledger, no card chrome. */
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
      <ol className="grid grid-cols-1 gap-x-12 md:grid-cols-2">
        {items.slice(0, 10).map((item, index) => {
          const itemTitle = getMediaTitle(item);
          return (
            <li key={item.id} className="border-b border-border-soft">
              <Link
                href={mediaHref(item)}
                className="group flex items-baseline gap-4 py-3.5 focus-ring"
              >
                <span className="w-7 shrink-0 font-serif text-lg italic tabular-nums text-muted-foreground">
                  {String(index + 1).padStart(2, "0")}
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

/** 06 — wide, cinematic anticipation cards. */
export function UpcomingStrip({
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
    <section aria-labelledby="upcoming">
      <SectionHeader
        id="upcoming"
        index="06"
        title={title}
        action={<ViewAllLink href={href}>Coming soon</ViewAllLink>}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 sm:gap-5">
        {items.slice(0, 4).map((item) => {
          const itemTitle = getMediaTitle(item);
          const banner = item.bannerImage ?? getMediaCover(item, "extraLarge");
          return (
            <Link
              key={item.id}
              href={mediaHref(item)}
              className="group relative block aspect-[16/10] overflow-hidden rounded-[3px] bg-surface-1 focus-ring-wide"
            >
              {banner && (
                <MediaImage
                  src={banner}
                  alt={itemTitle}
                  fill
                  sizes="(min-width: 1024px) 23vw, (min-width: 640px) 46vw, 94vw"
                  loading="lazy"
                  className="object-cover transition-transform duration-[1000ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04] motion-reduce:transform-none"
                />
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-4">
                <p className="font-mono text-[0.75rem] uppercase tracking-[0.16em] text-white/75">
                  {item.seasonYear ?? "TBA"}
                </p>
                <h3 className="mt-1 line-clamp-2 font-serif text-lg leading-[1.1] tracking-[-0.02em] text-white">
                  {itemTitle}
                </h3>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/** 07 — the community's highest-rated recent reviews. */
export function HomeReviews({ reviews }: { reviews: Review[] }) {
  "use memo";
  if (reviews.length === 0) return null;

  return (
    <section aria-labelledby="home-reviews">
      <SectionHeader
        id="home-reviews"
        index="07"
        title="From the community"
        action={<ViewAllLink href="/reviews">All reviews</ViewAllLink>}
      />
      <div className="grid grid-cols-1 gap-x-12 lg:grid-cols-2">
        {reviews.slice(0, 4).map((review) => (
          <ReviewCard key={review.id} review={review} showMedia />
        ))}
      </div>
    </section>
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
            href={`/anime/trending?genre=${encodeURIComponent(genre)}`}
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

/** The rule + title bar every section opens with, skeleton edition. */
function SectionHeaderSkeleton({ widthClassName }: { widthClassName: string }) {
  return (
    <div className="mb-8 border-b border-border-soft pb-4">
      <div className={`shimmer h-9 ${widthClassName} rounded-[2px]`} />
    </div>
  );
}

export function HomeSectionSkeleton({
  kind = "row",
}: {
  kind?: "row" | "mosaic" | "list" | "wide";
}) {
  if (kind === "mosaic") {
    return (
      <section>
        <SectionHeaderSkeleton widthClassName="w-56" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-5">
          <div className="col-span-2 row-span-2 shimmer min-h-[420px] rounded-[3px] sm:min-h-[560px]" />
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="shimmer aspect-[2/3] rounded-[3px]" />
          ))}
        </div>
      </section>
    );
  }

  if (kind === "list") {
    return (
      <section>
        <SectionHeaderSkeleton widthClassName="w-56" />
        <div className="grid grid-cols-1 gap-x-12 md:grid-cols-2">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="border-b border-border-soft py-4">
              <div className="shimmer h-5 w-full max-w-sm rounded-[2px]" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (kind === "wide") {
    return (
      <section>
        <SectionHeaderSkeleton widthClassName="w-48" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 sm:gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="shimmer aspect-[16/10] rounded-[3px]" />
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
