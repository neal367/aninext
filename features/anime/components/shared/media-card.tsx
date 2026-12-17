import Link from "next/link";

import { MediaImage } from "@/components/ui/media-image";
import {
  getMediaCover,
  getMediaMetaLine,
  getMediaTitle,
  stripHtml,
} from "@/features/anime/lib/media-helpers";
import { mediaHref } from "@/lib/routes";

import { MediaScore } from "./media-score";

import type { Media } from "@/features/anime/types/anime";

export function MediaCard({
  media,
  rank,
  viewTransition = false,
  priority = false,
  preview = true,
  sizes = "(min-width: 1280px) 20vw, (min-width: 1024px) 26vw, (min-width: 640px) 32vw, 48vw",
}: {
  media: Media;
  rank?: number | undefined;
  viewTransition?: boolean | undefined;
  priority?: boolean | undefined;
  /** CSS-only hover synopsis; disable on compact cards where it would be cramped. */
  preview?: boolean | undefined;
  /** Responsive `sizes` for the cover; rails pass their fixed card width. */
  sizes?: string | undefined;
}) {
  "use memo";
  const title = getMediaTitle(media);
  // Cards peak around 300px wide. `large` is the right direct-CDN payload;
  // extraLarge belongs to heroes.
  const cover = getMediaCover(media, "large");
  // Hover warms only the shared morph cover; pressing or focusing also warms
  // the destination banner.
  const preloadCover = getMediaCover(media, "extraLarge");
  const color = media.coverImage.color;
  const score = media.averageScore;
  const isReleasing = media.status === "RELEASING";
  const synopsis = stripHtml(media.description);
  const studio = media.studios?.nodes[0]?.name;

  const coverImage = cover ? (
    <MediaImage
      src={cover}
      alt={`${title} cover`}
      fill
      priority={priority}
      sizes={sizes}
      className="card-cover"
      // A plain CSS view-transition-name (not a React <ViewTransition>):
      // browse grids remount when filters change, and React ViewTransition
      // components remounting inside a transition started a document-level
      // View Transition that snapshotted the sticky header and flashed its
      // backdrop blur away. The destination hero still uses ViewTransition,
      // so the card → detail morph still pairs up on navigation.
      style={
        viewTransition
          ? {
              viewTransitionName: `media-cover-${media.id}`,
              viewTransitionClass: "morph",
            }
          : undefined
      }
    />
  ) : null;

  return (
    <Link
      href={mediaHref(media)}
      transitionTypes={["nav-forward"]}
      data-preload-images={preloadCover || undefined}
      data-preload-images-on-press={media.bannerImage}
      className="group block min-w-0 focus-ring-wide"
    >
      <div className="card-frame" style={!cover && color ? { backgroundColor: color } : undefined}>
        {coverImage ? (
          coverImage
        ) : (
          <div className="flex h-full items-center justify-center p-5 text-center">
            <span className="font-serif text-sm leading-tight text-paper/75">{title}</span>
          </div>
        )}

        <div className="card-scrim" />

        {/* CSS-only hover preview: no client JS per card. */}
        {preview && (
          <div data-slot="card-preview" aria-hidden="true" className="card-preview">
            <p className="line-clamp-3 text-[0.875rem] leading-5 text-white/75">
              {synopsis ?? media.genres.slice(0, 3).join(" · ")}
            </p>
            {studio && (
              <p className="mt-2 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-white/75">
                {studio}
              </p>
            )}
          </div>
        )}

        {rank !== undefined && rank <= 100 && (
          <span
            className={`pointer-events-none absolute left-2.5 top-2.5 rounded-[2px] bg-black/70 px-1.5 py-0.5 font-serif text-[0.9375rem] tabular-nums backdrop-blur-sm ${
              rank <= 3 ? "text-signal" : "text-white"
            }`}
          >
            {String(rank).padStart(2, "0")}
          </span>
        )}

        {score !== undefined && (
          <span className="pointer-events-none absolute right-2.5 top-2.5 rounded-[2px] bg-black/55 px-1.5 py-0.5 backdrop-blur-sm">
            <MediaScore score={score} className="text-[0.8125rem] text-white/90" />
          </span>
        )}

        {isReleasing && rank === undefined && (
          <span className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-1.5 rounded-[2px] bg-signal px-1.5 py-0.5 font-mono text-[0.75rem] uppercase tracking-[0.14em] text-signal-foreground">
            <span className="size-1 rounded-full bg-signal-foreground" />
            {media.type === "MANGA" ? "Ongoing" : "Live"}
          </span>
        )}
      </div>

      <div className="pt-2.5">
        <p className="card-title">{title}</p>
        <p className="card-meta">{getMediaMetaLine(media)}</p>
      </div>
    </Link>
  );
}

export function MediaCardSkeleton() {
  return (
    <div className="min-w-0">
      <div className="card-frame">
        <div className="shimmer absolute inset-0" />
      </div>
      <div className="space-y-2 pt-2.5">
        <div className="skeleton-line" />
        <div className="skeleton-line-sm" />
      </div>
    </div>
  );
}
