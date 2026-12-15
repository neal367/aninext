import Link from "next/link";
import { ViewTransition } from "react";

import { MediaImage } from "@/components/ui/media-image";
import { getMediaCover, getMediaMetaLine, getMediaTitle } from "@/features/anime/lib/media-helpers";
import { mediaHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { MediaScore } from "./media-score";

/**
 * A full-bleed artwork tile that anchors an editorial section.
 *
 * The homepage lead tile appears twice — once as the trending index's hero and
 * once as the seasonal mosaic's poster — with identical structure: cover or
 * banner, a bottom-up scrim, a bottom-aligned title block, and a slow zoom on
 * hover. Only the aspect ratio, the type scale and whether a score is shown
 * differ, so those are the only knobs; everything else is stated once here.
 */
export function PosterHero({
  media,
  sizes,
  priority = false,
  shareTransition = false,
  showScore = false,
  titleClassName,
  eyebrow,
  className,
}: {
  media: Parameters<typeof getMediaTitle>[0];
  sizes: string;
  priority?: boolean;
  /** Morph this cover into the detail hero (shared view-transition name). */
  shareTransition?: boolean;
  showScore?: boolean;
  titleClassName: string;
  /** Small run above the title, e.g. "No. 01". */
  eyebrow?: string;
  className?: string;
}) {
  const title = getMediaTitle(media);
  const image = media.bannerImage ?? getMediaCover(media, "extraLarge");
  const preloadImages = [media.bannerImage, getMediaCover(media, "extraLarge")]
    .filter((src): src is string => Boolean(src))
    .join(" ");
  const meta = getMediaMetaLine(media);

  const cover = image ? (
    <MediaImage
      src={image}
      alt={title}
      fill
      priority={priority}
      sizes={sizes}
      className="object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03] motion-reduce:transform-none"
    />
  ) : null;

  return (
    <Link
      href={mediaHref(media)}
      transitionTypes={["nav-forward"]}
      data-preload-images={preloadImages || undefined}
      className={cn(
        "group relative block overflow-hidden rounded-[3px] bg-surface-1 focus-ring-wide",
        className,
      )}
    >
      {cover &&
        (shareTransition ? (
          <ViewTransition name={`media-cover-${media.id}`} share="morph" default="none">
            {cover}
          </ViewTransition>
        ) : (
          cover
        ))}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 z-10 p-5 sm:p-7">
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            {eyebrow && (
              <p className="font-mono text-[0.8125rem] uppercase tracking-[0.16em] text-white/75">
                {eyebrow}
              </p>
            )}
            <h3 className={cn("line-clamp-2 font-serif text-white", titleClassName)}>{title}</h3>
            {meta && (
              <p className="mt-2 font-mono text-[0.8125rem] uppercase tracking-[0.12em] text-white/75">
                {meta}
              </p>
            )}
          </div>
          {showScore && media.averageScore !== undefined && (
            <MediaScore score={media.averageScore} className="shrink-0 text-lg text-white/90" />
          )}
        </div>
      </div>
    </Link>
  );
}
