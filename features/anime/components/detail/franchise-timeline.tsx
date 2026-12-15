import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";

import { Crossfade } from "@/components/ui/crossfade";
import { MediaImage } from "@/components/ui/media-image";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getFranchiseGraph } from "@/features/anime/anime-queries";
import { formatFuzzyDate } from "@/features/anime/lib/entity-format";
import { formatFormat } from "@/features/anime/lib/labels";
import { getCover, getMediaTitle, getTitle } from "@/features/anime/lib/media-helpers";
import { safeRead } from "@/features/anime/lib/safe-read";
import { franchiseHref, mediaHref } from "@/lib/routes";

import { MediaScore } from "../shared/media-score";

import type { FranchiseEntry } from "@/features/anime/lib/franchise";
import type { Media, MediaType } from "@/features/anime/types/anime";

export async function FranchiseSection({
  id,
  mediaType = "ANIME",
  includeAll = false,
}: {
  id: number | null;
  mediaType?: MediaType;
  includeAll?: boolean;
}) {
  if (id === null) notFound();

  const result = await safeRead(() => getFranchiseGraph(id, mediaType, includeAll));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  if (!result.data.media) notFound();

  return (
    <FranchisePage
      media={result.data.media}
      entries={result.data.entries}
      truncated={result.data.truncated}
      mediaType={mediaType}
      includeAll={includeAll}
    />
  );
}

export function FranchisePage({
  media,
  entries,
  truncated,
  mediaType = "ANIME",
  includeAll = false,
}: {
  media: Media;
  entries: FranchiseEntry[];
  truncated: boolean;
  mediaType?: MediaType;
  includeAll?: boolean;
}) {
  const title = getMediaTitle(media);
  const kind = mediaType === "MANGA" ? "manga" : "anime";

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <Link
        href={mediaHref(media)}
        transitionTypes={["nav-back"]}
        className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
      >
        ← Back to {title}
      </Link>

      <header className="mt-6 pb-4">
        <p className="font-mono text-[0.8125rem] uppercase tracking-[0.16em] text-signal">
          Franchise
        </p>
        <h1 className="display mt-2 text-[clamp(2.4rem,6vw,4rem)]">{title}</h1>
        <p className="mt-4 max-w-xl text-[0.95rem] leading-7 text-muted-foreground">
          Chronological release order across the whole {includeAll ? "anime and manga" : kind}{" "}
          franchise graph. Each label shows how a title connects to its neighbour in the chain.
        </p>
        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 font-mono text-[0.75rem] uppercase tracking-[0.12em]">
          <FranchiseModeLink href={franchiseHref(media.id, mediaType, false)} active={!includeAll}>
            {mediaType === "MANGA" ? "Manga only" : "Anime only"}
          </FranchiseModeLink>
          <FranchiseModeLink href={franchiseHref(media.id, mediaType, true)} active={includeAll}>
            Anime + manga
          </FranchiseModeLink>
        </div>
      </header>

      <div className="mt-10">
        <Crossfade key={includeAll ? "all" : "one"} name="franchise-timeline">
          <FranchiseTimeline entries={entries} truncated={truncated} mediaType={mediaType} />
        </Crossfade>
        {entries.length <= 1 && (
          <p className="mt-6 max-w-xl rounded-[2px] border border-border-soft bg-surface-1/40 p-4 text-sm leading-6 text-muted-foreground">
            AniList doesn&rsquo;t list any connected sequels, prequels, or side stories for this
            title yet.
            {!includeAll && " Switch to Anime + manga to include the other medium."}
          </p>
        )}
      </div>
    </div>
  );
}

function FranchiseModeLink({
  href,
  active,
  children,
}: {
  href: ReturnType<typeof franchiseHref>;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      {...(active ? { "aria-current": "page" as const } : {})}
      className={
        active
          ? "text-foreground underline decoration-signal underline-offset-4"
          : "text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
      }
    >
      {children}
    </Link>
  );
}

function FranchiseTimeline({
  entries,
  truncated,
  mediaType,
}: {
  entries: FranchiseEntry[];
  truncated: boolean;
  mediaType: MediaType;
}) {
  return (
    <>
      <ol className="relative border-l border-border-soft">
        {entries.map((entry) => {
          const node = entry.node;
          const title = getTitle(node.title);
          const cover = getCover(node.coverImage, "large");
          const preloadImages = [node.bannerImage, getCover(node.coverImage, "extraLarge")]
            .filter((src): src is string => Boolean(src))
            .join(" ");
          const date =
            formatFuzzyDate(node.startDate) ??
            (node.seasonYear ? String(node.seasonYear) : "Unknown");
          const nodeIsManga =
            node.type === "MANGA" || (node.type === undefined && mediaType === "MANGA");
          const length = nodeIsManga
            ? node.chapters
              ? `${node.chapters} ${node.chapters === 1 ? "chapter" : "chapters"}`
              : undefined
            : node.episodes
              ? `${node.episodes} ${node.episodes === 1 ? "episode" : "episodes"}`
              : undefined;
          const meta = [date, node.format ? formatFormat(node.format) : undefined, length]
            .filter(Boolean)
            .join(" · ");

          return (
            <li key={node.id} className="relative pb-8 pl-6 last:pb-0">
              <span
                aria-hidden="true"
                className={`absolute -left-[5px] top-2 size-2.5 rounded-full ${
                  entry.current ? "bg-signal" : "bg-border"
                }`}
              />
              <Link
                href={mediaHref(node)}
                transitionTypes={["nav-forward"]}
                data-preload-images={preloadImages || undefined}
                className="group flex items-start gap-4 focus-ring"
              >
                <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded-[2px] bg-surface-2">
                  {cover ? (
                    <ViewTransition name={`media-cover-${node.id}`} share="morph" default="none">
                      <MediaImage
                        src={cover}
                        alt={title}
                        fill
                        sizes="64px"
                        className="object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
                      />
                    </ViewTransition>
                  ) : (
                    <span className="flex h-full items-center justify-center p-1 text-center font-mono text-[0.625rem] uppercase text-muted-foreground">
                      {title}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground">
                    {entry.current ? "You are here" : entry.relation}
                  </p>
                  <p className="mt-1 truncate font-serif text-base leading-snug text-foreground transition-colors group-hover:text-signal">
                    {title}
                  </p>
                  <p className="row-sub">{meta}</p>
                </div>
                {node.averageScore !== undefined && (
                  <MediaScore score={node.averageScore} className="text-[0.8125rem]" />
                )}
              </Link>
            </li>
          );
        })}
      </ol>
      {truncated && (
        <p className="mt-6 font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground">
          Large franchise — showing the earliest {entries.length} titles in release order.
        </p>
      )}
    </>
  );
}

export function FranchiseSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="shimmer h-3 w-28 rounded-[2px]" />
      <div className="mt-6 pb-4">
        <div className="shimmer h-3 w-16 rounded-[2px]" />
        <div className="shimmer mt-3 h-12 w-2/3 rounded-[2px]" />
        <div className="shimmer mt-4 h-4 w-full max-w-xl rounded-[2px]" />
      </div>
      <div className="mt-10 space-y-6 border-l border-border-soft pl-6">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="flex items-start gap-4">
            <div className="shimmer h-24 w-16 rounded-[2px]" />
            <div className="flex-1 space-y-2">
              <div className="shimmer h-3 w-20 rounded-[2px]" />
              <div className="shimmer h-4 w-1/2 rounded-[2px]" />
              <div className="shimmer h-3 w-1/3 rounded-[2px]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
