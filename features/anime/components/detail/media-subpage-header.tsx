import Link from "next/link";
import { ViewTransition } from "react";

import { MediaImage } from "@/components/ui/media-image";
import { getCover, getTitle } from "@/features/anime/lib/media-helpers";
import { mediaHref } from "@/lib/routes";

import type { Media } from "@/features/anime/types/anime";

type HeaderMedia = Pick<Media, "id" | "type" | "title" | "coverImage">;

/**
 * Shared header for the media subpages (cast, episodes, reviews): an explicit
 * back link plus the cover/title link the franchise page already had, so
 * every subpage offers the same way home.
 */
export function MediaSubpageHeader({
  media,
  label,
  meta,
}: {
  media: HeaderMedia;
  label: string;
  meta?: string | undefined;
}) {
  "use memo";
  const title = getTitle(media.title);
  const cover = getCover(media.coverImage, "medium");
  const href = mediaHref(media);

  return (
    <>
      <Link
        href={href}
        transitionTypes={["nav-back"]}
        className="inline-flex min-h-9 items-center rounded-[2px] font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
      >
        ← Back to {title}
      </Link>
      <Link
        href={href}
        transitionTypes={["nav-back"]}
        className="group mt-4 flex items-center gap-4 rounded-[2px] focus-ring"
      >
        <ViewTransition name={`media-cover-${media.id}`} share="morph" default="none">
          <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-[2px] bg-surface-2">
            {cover ? (
              <MediaImage
                src={cover}
                alt={`${title} cover`}
                fill
                sizes="56px"
                className="object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center p-1 text-center font-mono text-[0.6875rem] uppercase text-muted-foreground">
                {title}
              </div>
            )}
          </div>
        </ViewTransition>
        <div className="min-w-0">
          <p className="font-mono text-[0.75rem] uppercase tracking-[0.16em] text-signal">
            {label}
          </p>
          <h1 className="display display-clamp mt-1 line-clamp-2 text-[clamp(1.8rem,4vw,3rem)]">
            {title}
          </h1>
          {meta && (
            <p className="mt-1 font-mono text-[0.8125rem] uppercase tracking-[0.1em] text-muted-foreground">
              {meta}
            </p>
          )}
        </div>
      </Link>
    </>
  );
}
