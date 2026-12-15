import { ArrowRightIcon, ThumbsUpIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Crossfade } from "@/components/ui/crossfade";
import { MediaImage } from "@/components/ui/media-image";
import { Skeleton } from "@/components/ui/skeleton";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getMediaHeader, getRecommendations } from "@/features/anime/anime-queries";
import { formatCount } from "@/features/anime/lib/entity-format";
import { formatFormat } from "@/features/anime/lib/labels";
import { getCover, getTitle } from "@/features/anime/lib/media-helpers";
import { safeRead } from "@/features/anime/lib/safe-read";
import { mediaHref, recommendationsHref, userHref } from "@/lib/routes";

import { EmptyState } from "../shared/empty-state";

import type { Media, RecommendationPair } from "@/features/anime/types/anime";

export async function RecommendationsSection({
  mediaId,
  page,
}: {
  mediaId: number | null;
  page: number;
}) {
  // Anchor resolution: media ids are unique across types, so try anime then
  // manga with the lightweight header query (the full detail batch is far too
  // heavy for a title line).
  let anchor: Media | null = null;
  if (mediaId !== null) {
    const anime = await safeRead(() => getMediaHeader(mediaId, "ANIME"));
    if ("error" in anime) return <SourceErrorPanel info={anime.error} />;
    anchor = anime.data;
    if (!anchor) {
      const manga = await safeRead(() => getMediaHeader(mediaId, "MANGA"));
      if ("error" in manga) return <SourceErrorPanel info={manga.error} />;
      anchor = manga.data;
    }
    if (!anchor) notFound();
  }

  const result = await safeRead(() => getRecommendations(mediaId, page));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;

  const { items, pageInfo } = result.data;
  const totalPages = Math.max(1, Math.ceil(pageInfo.total / 24));
  const title = anchor ? `Fans of ${getTitle(anchor.title)} also like` : "Top recommendations";
  const linkClass =
    "inline-flex min-h-9 items-center rounded-[2px] font-mono text-[0.75rem] uppercase tracking-[0.12em] underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring text-muted-foreground";

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <header>
        <h1 className="display text-[clamp(2.4rem,6vw,4rem)] leading-[1.05]">{title}</h1>
        {anchor ? (
          <p className="mt-3 text-[0.95rem] leading-7 text-muted-foreground">
            Pairs the community recommends from{" "}
            <Link
              href={mediaHref(anchor)}
              className="text-foreground/80 underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring"
            >
              {getTitle(anchor.title)}
            </Link>
            .{" "}
            <Link href={recommendationsHref(null)} className={linkClass}>
              View top overall →
            </Link>
          </p>
        ) : (
          <p className="mt-3 max-w-xl text-[0.95rem] leading-7 text-muted-foreground">
            Community-recommended pairs, ranked by votes.
          </p>
        )}
      </header>

      <Crossfade key={`${mediaId ?? "all"}-${page}`} name="recommendations-list">
        {items.length === 0 ? (
          <div className="mt-10">
            <EmptyState
              icon={ThumbsUpIcon}
              title="No recommendations"
              description="No community pairs found for this page."
            />
          </div>
        ) : (
          <div className="mt-6 space-y-0.5">
            {items.map((pair) => (
              <PairRow key={pair.id} pair={pair} showSource={!anchor} />
            ))}
          </div>
        )}

        {!(page <= 1 && !pageInfo.hasNextPage) && (
          <nav
            aria-label="Recommendation pages"
            className="mt-8 flex items-center justify-between pt-4 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
          >
            {page > 1 ? (
              <Link
                href={recommendationsHref(mediaId, page - 1)}
                transitionTypes={["nav-back"]}
                className={linkClass}
              >
                Previous
              </Link>
            ) : (
              <span />
            )}
            <span>
              Page {page} of {totalPages}
            </span>
            {pageInfo.hasNextPage ? (
              <Link
                href={recommendationsHref(mediaId, page + 1)}
                transitionTypes={["nav-forward"]}
                className={linkClass}
              >
                Next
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

function PairRow({ pair, showSource }: { pair: RecommendationPair; showSource: boolean }) {
  const sourceTitle = getTitle(pair.media.title);
  const recTitle = getTitle(pair.mediaRecommendation.title);

  return (
    <article className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
      {showSource && (
        <>
          <PairLink media={pair.media} />
          <ArrowRightIcon aria-hidden="true" className="size-4 shrink-0 text-signal" />
        </>
      )}
      <PairLink media={pair.mediaRecommendation} />
      <div className="ml-auto flex shrink-0 flex-col items-end gap-1">
        <span className="inline-flex items-center gap-1.5 rounded-[2px] bg-surface-2 px-2 py-1 font-mono text-[0.6875rem] tabular-nums text-foreground/80">
          <ThumbsUpIcon className="size-3 text-signal" />
          {formatCount(pair.rating)}
        </span>
        {pair.user && (
          <span className="font-mono text-[0.625rem] uppercase tracking-[0.1em] text-muted-foreground">
            by{" "}
            <Link
              href={userHref(pair.user.name)}
              className="underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
            >
              {pair.user.name}
            </Link>
          </span>
        )}
      </div>
      <span className="sr-only">
        {sourceTitle} recommended {recTitle}
      </span>
    </article>
  );
}

function PairLink({ media }: { media: RecommendationPair["media"] }) {
  const title = getTitle(media.title);
  const cover = getCover(media.coverImage, "medium");
  const format = media.format ? formatFormat(media.format) : undefined;
  const type = media.type === "MANGA" ? "Manga" : "Anime";
  // Manga's default format label is "Manga" too; show it once.
  const meta = format && format.toLowerCase() !== type.toLowerCase() ? `${format} · ${type}` : type;
  return (
    <Link href={mediaHref(media)} className="group flex min-w-0 items-center gap-3 focus-ring">
      <span className="relative h-16 w-11 shrink-0 overflow-hidden rounded-[2px] bg-surface-2">
        {cover && <MediaImage src={cover} alt={title} fill sizes="44px" className="object-cover" />}
      </span>
      <span className="min-w-0">
        <span className="row-title block truncate transition-colors group-hover:text-signal">
          {title}
        </span>
        <span className="row-sub block">{meta}</span>
      </span>
    </Link>
  );
}

export function RecommendationsSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="shimmer h-14 w-2/3 rounded-[2px]" />
      <div className="mt-10 space-y-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4">
            <Skeleton className="h-16 w-11 shrink-0" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-6" />
            <Skeleton className="h-16 w-11 shrink-0" />
            <Skeleton className="h-4 w-40" />
          </div>
        ))}
      </div>
    </div>
  );
}
