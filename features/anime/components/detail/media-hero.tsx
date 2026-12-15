import {
  CalendarIcon,
  ClapperboardIcon,
  ExternalLinkIcon,
  ListOrderedIcon,
  PlayIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import { preload } from "react-dom";

import { MediaImage } from "@/components/ui/media-image";
import { formatFuzzyDate } from "@/features/anime/lib/entity-format";
import { formatCountry } from "@/features/anime/lib/labels";
import {
  formatFormat,
  formatSource,
  formatStatus,
  getFaviconUrl,
  getMediaCover,
  getMediaTitle,
  getStreamingLinks,
  stripHtml,
} from "@/features/anime/lib/media-helpers";
import {
  calendarHref,
  episodesHref,
  franchiseHref,
  mediaCastHref,
  mediaReviewsHref,
  staffHref,
  studioHref,
} from "@/lib/routes";
import { cn } from "@/lib/utils";

import { MediaScore } from "../shared/media-score";

import type { Media, StaffEdge } from "@/features/anime/types/anime";

/**
 * Shared hero for anime and manga. The two differ only in the metadata run and
 * the action links: manga replaces episodes/duration with chapters/volumes,
 * shows its authors, and has no trailer or streaming shelf.
 */
export function MediaHero({
  media,
  kind,
  authors = [],
}: {
  media: Media;
  kind: "anime" | "manga";
  authors?: StaffEdge[];
}) {
  const isManga = kind === "manga" || media.type === "MANGA";
  const title = getMediaTitle(media);
  const cover = getMediaCover(media, "extraLarge");
  const banner = media.bannerImage;
  const color = media.coverImage.color;
  const description = stripHtml(media.description);
  const studio = media.studios?.nodes[0];
  const streamingLinks = getStreamingLinks(media.externalLinks);
  // The banner is this page's LCP element and the cover is the shared-element
  // morph target, so ask for both explicitly and let React hoist the hints into
  // <head> before the markup streams.
  const heroImage = banner ?? cover;
  if (heroImage) preload(heroImage, { as: "image", fetchPriority: "high" });
  if (cover && cover !== heroImage) preload(cover, { as: "image", fetchPriority: "high" });

  return (
    <section className="relative">
      <div className="relative h-[300px] overflow-hidden sm:h-[380px] lg:h-[440px]">
        {banner ? (
          <MediaImage
            src={banner}
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-[50%_30%]"
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background: color
                ? `linear-gradient(120deg, ${color}70, var(--surface-2) 75%)`
                : "linear-gradient(120deg, var(--surface-2), var(--background) 75%)",
            }}
          />
        )}
        {/* Progressive frosted falloff: sharp banner at the top, deep blur under
            the overlapping cover and title so the artwork melts into the page. */}
        <div
          aria-hidden="true"
          className="mask-fade-b pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-b from-transparent via-background/10 to-background/25 backdrop-blur-[2px] backdrop-saturate-[1.15] sm:h-56 lg:h-64"
        />
        <div
          aria-hidden="true"
          className="mask-fade-b pointer-events-none absolute inset-x-0 bottom-0 h-28 backdrop-blur-2xl backdrop-saturate-150 sm:h-36 lg:h-44"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background via-background/35 to-background/5" />
      </div>

      <div className="relative mx-auto -mt-24 w-full max-w-[1760px] px-4 pb-10 sm:-mt-32 sm:px-7 lg:-mt-36 lg:px-10">
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-[250px_minmax(0,1fr)] lg:items-end lg:gap-10">
          <div className="relative mx-auto w-40 shrink-0 sm:mx-0 sm:w-52 lg:w-[250px]">
            <div
              className="relative aspect-[2/3] overflow-hidden rounded-[3px] bg-surface-2 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)]"
              style={color ? { backgroundColor: color } : undefined}
            >
              {cover ? (
                <ViewTransition name={`media-cover-${media.id}`} share="morph" default="none">
                  <MediaImage
                    src={cover}
                    alt={`${title} cover`}
                    fill
                    priority
                    sizes="250px"
                    className="object-cover"
                  />
                </ViewTransition>
              ) : (
                <div className="flex h-full items-center justify-center p-6 text-center">
                  <span className="font-serif text-sm leading-tight text-paper/80">{title}</span>
                </div>
              )}
            </div>
          </div>

          <div className="min-w-0 self-end">
            <h1
              className="display-tight line-clamp-2 text-[clamp(2.4rem,5.5vw,5rem)] text-white"
              data-testid="anime-title"
            >
              {title}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[0.875rem] uppercase tracking-[0.1em] text-white/75">
              {media.averageScore !== undefined && (
                <MediaScore score={media.averageScore} className="text-[0.875rem] text-white" />
              )}
              {media.format && <span>{formatFormat(media.format)}</span>}
              {isManga ? (
                <>
                  {media.chapters && <span>{media.chapters} chapters</span>}
                  {media.volumes && <span>{media.volumes} volumes</span>}
                </>
              ) : (
                <>
                  {media.episodes && <span>{media.episodes} episodes</span>}
                  {media.duration && <span>{media.duration} min</span>}
                </>
              )}
              {media.source && <span>{formatSource(media.source)}</span>}
              {media.endDate && formatFuzzyDate(media.endDate) && (
                <span>Ended {formatFuzzyDate(media.endDate)}</span>
              )}
              {media.countryOfOrigin && <span>{formatCountry(media.countryOfOrigin)}</span>}
              {media.isLicensed && <span>Licensed</span>}
              {!isManga && studio && (
                <Link
                  href={studioHref(studio.id, studio.name)}
                  transitionTypes={["nav-forward"]}
                  className="text-white/80 transition-colors hover:text-signal focus-ring"
                >
                  {studio.name}
                </Link>
              )}
              {media.status && (
                <span
                  className={cn(
                    "flex items-center gap-1.5",
                    media.status === "RELEASING" ? "text-signal" : "text-white/75",
                  )}
                >
                  {media.status === "RELEASING" && (
                    <span className="size-1 rounded-full bg-signal" />
                  )}
                  {formatStatus(media.status, isManga ? "MANGA" : "ANIME")}
                </span>
              )}
              {media.idMal && (
                <a
                  href={`https://myanimelist.net/${isManga ? "manga" : "anime"}/${media.idMal}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-white/75 transition-colors hover:text-white focus-ring"
                >
                  MAL <ExternalLinkIcon className="size-3" />
                </a>
              )}
            </div>

            {isManga && authors.length > 0 && (
              <p className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[0.875rem] leading-6 text-white/65">
                {authors.map((edge) => (
                  <span key={`${edge.node.id}-${edge.role}`}>
                    <span className="font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-white/45">
                      {edge.role}
                    </span>{" "}
                    <Link
                      href={staffHref(edge.node.id, edge.node.name.full)}
                      transitionTypes={["nav-forward"]}
                      className="text-white/80 transition-colors hover:text-signal focus-ring"
                    >
                      {edge.node.name.full}
                    </Link>
                  </span>
                ))}
              </p>
            )}

            {media.synonyms && media.synonyms.length > 0 && (
              <p className="mt-2 text-[0.875rem] leading-6 text-white/65">
                Also known as {media.synonyms.slice(0, 3).join(" · ")}
              </p>
            )}

            {description && (
              <p className="mt-5 line-clamp-3 max-w-3xl text-[0.95rem] leading-7 text-white/85">
                {description}
              </p>
            )}

            {!isManga && (
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                {media.trailer?.id && media.trailer.site === "youtube" && (
                  <a
                    href="#trailer"
                    className="inline-flex min-h-9 items-center gap-2 font-mono text-[0.8125rem] uppercase tracking-[0.14em] text-white transition-colors hover:text-signal focus-ring-wide"
                  >
                    <PlayIcon className="size-3 fill-current" /> Trailer
                  </a>
                )}
                {streamingLinks.slice(0, 4).map((link) => {
                  const favicon = getFaviconUrl(link.url);
                  return (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-mono text-[0.8125rem] uppercase tracking-[0.12em] text-white/75 transition-colors hover:text-white"
                    >
                      {favicon ? (
                        <Image
                          src={favicon}
                          alt=""
                          width={14}
                          height={14}
                          className="size-3.5 rounded-[2px]"
                          unoptimized
                        />
                      ) : (
                        <ExternalLinkIcon className="size-3" />
                      )}
                      {link.site}
                    </a>
                  );
                })}
                <Link
                  href={episodesHref(media.id)}
                  transitionTypes={["nav-forward"]}
                  className="inline-flex min-h-9 items-center gap-1.5 font-mono text-[0.8125rem] uppercase tracking-[0.14em] text-white/75 transition-colors hover:text-white focus-ring"
                >
                  <ClapperboardIcon className="size-3.5" /> Episodes
                </Link>
                {media.nextAiringEpisode && (
                  <a
                    href={calendarHref(media.id)}
                    className="inline-flex min-h-9 items-center gap-1.5 font-mono text-[0.8125rem] uppercase tracking-[0.14em] text-white/75 transition-colors hover:text-white focus-ring"
                  >
                    <CalendarIcon className="size-3.5" /> Calendar
                  </a>
                )}
                <Link
                  href={franchiseHref(media.id, "ANIME")}
                  transitionTypes={["nav-forward"]}
                  className="inline-flex min-h-9 items-center gap-1.5 font-mono text-[0.8125rem] uppercase tracking-[0.14em] text-white/75 transition-colors hover:text-white focus-ring"
                >
                  <ListOrderedIcon className="size-3.5" /> Watch order
                </Link>
              </div>
            )}

            {isManga && (
              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
                <Link
                  href={franchiseHref(media.id, "MANGA")}
                  transitionTypes={["nav-forward"]}
                  className="inline-flex min-h-9 items-center gap-1.5 font-mono text-[0.8125rem] uppercase tracking-[0.14em] text-white/75 transition-colors hover:text-white focus-ring"
                >
                  <ListOrderedIcon className="size-3.5" /> Read order
                </Link>
                <Link
                  href={mediaCastHref(media)}
                  transitionTypes={["nav-forward"]}
                  className="inline-flex min-h-9 items-center gap-1.5 font-mono text-[0.8125rem] uppercase tracking-[0.14em] text-white/75 transition-colors hover:text-white focus-ring"
                >
                  <ClapperboardIcon className="size-3.5" /> Full cast
                </Link>
                <Link
                  href={mediaReviewsHref(media)}
                  transitionTypes={["nav-forward"]}
                  className="inline-flex min-h-9 items-center gap-1.5 font-mono text-[0.8125rem] uppercase tracking-[0.14em] text-white/75 transition-colors hover:text-white focus-ring"
                >
                  All reviews
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
