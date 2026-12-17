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
 * once as the seasonal mosaic's poster — with identical structure: banner or
 * cover, a bottom-up scrim, a bottom-aligned title block, and a slow zoom on
 * hover. Only the aspect ratio, the type scale and whether a score is shown
 * differ, so those are the only knobs; everything else is stated once here.
 *
 * Banners are 16:9 while covers are 2:3. When a banner is missing in a
 * landscape tile, a cropped cover would show a narrow strip of the poster;
 * instead the cover becomes a dark blurred backdrop with the full poster
 * centered on top.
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
  const banner = media.bannerImage;
  const cover = getMediaCover(media, "extraLarge");
  const meta = getMediaMetaLine(media);

  const coverPoster = cover ? (
    <MediaImage
      src={cover}
      alt={title}
      fill
      priority={priority}
      sizes={sizes}
      className="object-cover object-[50%_20%]"
    />
  ) : null;

  const artwork = banner ? (
    <MediaImage
      src={banner}
      alt={title}
      fill
      priority={priority}
      sizes={sizes}
      className="object-cover object-[50%_28%] transition-transform duration-[1200ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03] motion-reduce:transform-none"
    />
  ) : cover ? (
    <>
      <MediaImage
        src={cover}
        alt=""
        fill
        priority={priority}
        sizes={sizes}
        className="scale-110 object-cover opacity-45 blur-2xl"
      />
      <div className="absolute inset-0 flex items-center justify-center pb-12 sm:pb-14">
        <div className="relative aspect-[2/3] h-[68%] overflow-hidden rounded-[2px] shadow-[0_24px_50px_-18px_rgba(0,0,0,0.9)]">
          {shareTransition ? (
            <ViewTransition name={`media-cover-${media.id}`} share="morph" default="none">
              {coverPoster}
            </ViewTransition>
          ) : (
            coverPoster
          )}
        </div>
      </div>
    </>
  ) : null;

  return (
    <Link
      href={mediaHref(media)}
      transitionTypes={["nav-forward"]}
      data-preload-images={cover || undefined}
      data-preload-images-on-press={banner}
      className={cn(
        "group relative block overflow-hidden rounded-[3px] bg-surface-1 focus-ring-wide",
        className,
      )}
    >
      {banner && shareTransition && cover ? (
        <ViewTransition name={`media-cover-${media.id}`} share="morph" default="none">
          <span className="absolute inset-0 block">{artwork}</span>
        </ViewTransition>
      ) : (
        artwork
      )}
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
