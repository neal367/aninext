import Link from "next/link";
import { notFound } from "next/navigation";

import { MediaImage } from "@/components/ui/media-image";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getAnimePageBatch, getMangaPageBatch, getMediaCast } from "@/features/anime/anime-queries";
import { getMediaCover, getMediaTitle } from "@/features/anime/lib/media-helpers";
import { safeRead } from "@/features/anime/lib/safe-read";
import { mediaCastHref, mediaHref } from "@/lib/routes";

import { AnimeCharacters } from "./anime-characters";

import type { MediaType } from "@/features/anime/types/anime";

export async function MediaCastSection({
  id,
  mediaType,
  page,
}: {
  id: number | null;
  mediaType: MediaType;
  page: number;
}) {
  if (id === null) notFound();

  const [batchResult, castResult] = await Promise.all([
    safeRead(() => (mediaType === "MANGA" ? getMangaPageBatch(id) : getAnimePageBatch(id))),
    safeRead(() => getMediaCast(id, mediaType, page)),
  ]);
  if ("error" in batchResult) return <SourceErrorPanel info={batchResult.error} />;
  if ("error" in castResult) return <SourceErrorPanel info={castResult.error} />;
  if (!batchResult.data.media) notFound();

  const media = batchResult.data.media;
  const { edges, pageInfo } = castResult.data;
  const title = getMediaTitle(media);
  const cover = getMediaCover(media, "medium");
  const totalPages = Math.max(1, Math.ceil(pageInfo.total / 50));
  const linkClass =
    "inline-flex min-h-9 items-center rounded-[2px] font-mono text-[0.75rem] uppercase tracking-[0.12em] underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring text-muted-foreground";

  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <Link
        href={mediaHref(media)}
        transitionTypes={["nav-back"]}
        className="group flex items-center gap-4 focus-ring"
      >
        <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded-[2px] bg-surface-2">
          {cover ? (
            <MediaImage
              src={cover}
              alt={`${title} cover`}
              fill
              sizes="56px"
              className="object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center p-1 text-center font-mono text-[0.625rem] uppercase text-muted-foreground">
              {title}
            </div>
          )}
        </div>
        <div className="min-w-0">
          <p className="font-mono text-[0.75rem] uppercase tracking-[0.16em] text-signal">
            Full cast
          </p>
          <h1 className="display mt-1 line-clamp-2 text-[clamp(1.8rem,4vw,3rem)]">{title}</h1>
        </div>
      </Link>

      <div className="mt-10">
        <AnimeCharacters edges={edges} />
      </div>

      <nav
        aria-label="Cast pages"
        className="mt-8 flex items-center justify-between font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
      >
        {page > 1 ? (
          <Link
            href={mediaCastHref(media, page - 1)}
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
            href={mediaCastHref(media, page + 1)}
            transitionTypes={["nav-forward"]}
            className={linkClass}
          >
            Next
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}

export function MediaCastSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="space-y-4">
        <div className="shimmer h-4 w-24 rounded-[2px]" />
        <div className="shimmer h-12 w-2/3 rounded-[2px]" />
      </div>
      <div className="mt-10 grid grid-cols-1 gap-x-10 lg:grid-cols-2 2xl:grid-cols-3">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 py-3">
            <div className="shimmer h-16 w-12 shrink-0 rounded-[2px]" />
            <div className="flex-1 space-y-2">
              <div className="shimmer h-3.5 w-3/4 rounded-[2px]" />
              <div className="shimmer h-2.5 w-1/3 rounded-[2px]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
