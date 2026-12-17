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
import {
  formatChapterCount,
  formatEpisodeCount,
  formatMediaRelease,
  formatRuntime,
  formatVolumeCount,
} from "@/features/anime/lib/entity-format";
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
import type { ReactNode } from "react";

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
  const statusLabel = media.status
    ? formatStatus(media.status, isManga ? "MANGA" : "ANIME")
    : undefined;
  const release = formatMediaRelease(media);
  const summaryParts = [
    media.format ? formatFormat(media.format) : undefined,
    isManga ? formatChapterCount(media.chapters) : formatEpisodeCount(media.episodes),
    isManga ? formatVolumeCount(media.volumes) : formatRuntime(media.duration),
  ].filter((part): part is string => Boolean(part));
  const factCandidates: Array<{ label: string; value: ReactNode } | null> = [
    media.source ? { label: "Source", value: formatSource(media.source) } : null,
    release ? { label: isManga ? "Published" : "Release", value: release } : null,
    media.countryOfOrigin
      ? { label: "Country", value: formatCountry(media.countryOfOrigin) }
      : null,
    !isManga && studio
      ? {
          label: "Studio",
          value: (
            <Link
              href={studioHref(studio.id, studio.name)}
              transitionTypes={["nav-forward"]}
              className="text-white/90 underline decoration-white/25 underline-offset-4 transition-colors hover:text-signal hover:decoration-signal focus-ring"
            >
              {studio.name}
            </Link>
          ),
        }
      : null,
    media.isLicensed ? { label: "Licensed", value: "Yes" } : null,
  ];
  const facts = factCandidates.filter(
    (fact): fact is { label: string; value: ReactNode } => fact !== null,
  );
  const actionClass =
    "inline-flex min-h-9 items-center gap-1.5 rounded-[2px] border border-white/20 bg-black/25 px-3 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-white/85 backdrop-blur-sm transition-colors hover:border-white/50 hover:text-white focus-ring";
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
              className="relative aspect-[2/3] overflow-hidden rounded-[3px] bg-surface-2 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)] ring-1 ring-white/10"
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
            <p className="font-mono text-[0.75rem] uppercase tracking-[0.18em] text-signal">
              {isManga ? "Manga" : "Anime"}
            </p>
            <h1
              className="display-tight display-clamp mt-1.5 line-clamp-2 text-[clamp(2.4rem,5.5vw,5rem)] text-white"
              data-testid="anime-title"
            >
              {title}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              {media.averageScore !== undefined && (
                <MediaScore score={media.averageScore} className="text-[0.875rem] text-white" />
              )}
              {statusLabel && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-0.5 font-mono text-[0.75rem] uppercase tracking-[0.1em]",
                    media.status === "RELEASING"
                      ? "border-signal/50 bg-signal/15 text-signal"
                      : "border-white/15 bg-black/20 text-white/80",
                  )}
                >
                  {media.status === "RELEASING" && (
                    <span className="size-1 rounded-full bg-signal" />
                  )}
                  {statusLabel}
                </span>
              )}
              {summaryParts.length > 0 && (
                <span className="font-mono text-[0.8125rem] uppercase tracking-[0.1em] text-white/80">
                  {summaryParts.join(" · ")}
                </span>
              )}
              {media.idMal && (
                <a
                  href={`https://myanimelist.net/${isManga ? "manga" : "anime"}/${media.idMal}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-white/70 transition-colors hover:text-signal focus-ring"
                >
                  MyAnimeList <ExternalLinkIcon className="size-3" />
                </a>
              )}
            </div>

            {facts.length > 0 && (
              <dl className="mt-4 grid max-w-3xl grid-cols-2 gap-x-6 gap-y-3.5 border-t border-white/10 pt-4 sm:flex sm:flex-wrap sm:gap-x-9">
                {facts.map((fact) => (
                  <div key={fact.label} className="min-w-0 sm:min-w-[5.5rem]">
                    <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-white/70">
                      {fact.label}
                    </dt>
                    <dd className="mt-0.5 text-[0.9375rem] leading-6 text-white/90">
                      {fact.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            {isManga && authors.length > 0 && (
              <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[0.875rem] leading-6 text-white/75">
                {authors.map((edge) => (
                  <span key={`${edge.node.id}-${edge.role}`}>
                    <span className="font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-white/70">
                      {edge.role}
                    </span>{" "}
                    <Link
                      href={staffHref(edge.node.id, edge.node.name.full)}
                      transitionTypes={["nav-forward"]}
                      className="text-white/90 transition-colors hover:text-signal focus-ring"
                    >
                      {edge.node.name.full}
                    </Link>
                  </span>
                ))}
              </p>
            )}

            {media.synonyms && media.synonyms.length > 0 && (
              <p className="mt-2 text-[0.875rem] leading-6 text-white/75">
                Also known as {media.synonyms.slice(0, 3).join(" · ")}
              </p>
            )}

            {description && (
              <p
                className={cn(
                  "mt-5 max-w-3xl text-[0.95rem] leading-7 text-pretty text-white/85",
                  // Manga repeats the full synopsis in its About section below
                  // the hero; anime has no About section, so show all of it here.
                  isManga && "line-clamp-3",
                )}
              >
                {description}
              </p>
            )}

            {!isManga && (
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                {media.trailer?.id && media.trailer.site === "youtube" && (
                  <a href="#trailer" className={actionClass}>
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
                  className={actionClass}
                >
                  <ClapperboardIcon className="size-3.5" /> Episodes
                </Link>
                {media.nextAiringEpisode && (
                  <a href={calendarHref(media.id)} className={actionClass}>
                    <CalendarIcon className="size-3.5" /> Calendar
                  </a>
                )}
                <Link
                  href={franchiseHref(media.id, "ANIME")}
                  transitionTypes={["nav-forward"]}
                  className={actionClass}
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
                  className={actionClass}
                >
                  <ListOrderedIcon className="size-3.5" /> Read order
                </Link>
                <Link
                  href={mediaCastHref(media)}
                  transitionTypes={["nav-forward"]}
                  className={actionClass}
                >
                  <ClapperboardIcon className="size-3.5" /> Full cast
                </Link>
                <Link
                  href={mediaReviewsHref(media)}
                  transitionTypes={["nav-forward"]}
                  className={actionClass}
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
