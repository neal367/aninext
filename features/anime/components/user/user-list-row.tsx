import Link from "next/link";

import { MediaImage } from "@/components/ui/media-image";
import { formatFuzzyDate } from "@/features/anime/lib/entity-format";
import { formatFormat } from "@/features/anime/lib/labels";
import { getCover, getTitle } from "@/features/anime/lib/media-helpers";
import { mediaHref } from "@/lib/routes";

import { MediaScore } from "../shared/media-score";

import type { UserListType } from "@/features/anime/lib/user-profile";
import type { UserListEntry } from "@/features/anime/types/anime";

export function UserListRow({ entry, type }: { entry: UserListEntry; type: UserListType }) {
  const media = entry.media;
  if (!media) return null;

  const title = getTitle(media.title);
  const cover = getCover(media.coverImage, "medium");
  const total = type === "anime" ? media.episodes : media.chapters;
  const unit = type === "anime" ? "episodes" : "chapters";
  const progress = total ? `${entry.progress} / ${total} ${unit}` : `${entry.progress} ${unit}`;
  const volumes =
    type === "manga" && entry.progressVolumes
      ? media.volumes
        ? `${entry.progressVolumes} / ${media.volumes} volumes`
        : `${entry.progressVolumes} volumes`
      : undefined;
  const started = formatFuzzyDate(entry.startedAt);
  const completed = formatFuzzyDate(entry.completedAt);
  const dateRange = started && completed ? `${started} – ${completed}` : (completed ?? started);
  const repeat =
    entry.repeat !== undefined && entry.repeat > 0
      ? `${type === "anime" ? "Rewatched" : "Reread"} ×${entry.repeat}`
      : undefined;
  const meta = [
    media.format ? formatFormat(media.format) : undefined,
    progress,
    volumes,
    repeat,
    dateRange,
  ]
    .filter(Boolean)
    .join(" · ");
  const score = entry.score !== undefined && entry.score > 0 ? entry.score : undefined;

  return (
    <Link href={mediaHref(media)} className="group flex items-center gap-4 py-3 focus-ring">
      <div className="relative h-16 w-11 shrink-0 overflow-hidden rounded-[2px] bg-surface-2">
        {cover ? (
          <MediaImage
            src={cover}
            alt={title}
            fill
            sizes="44px"
            className="object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
          />
        ) : (
          <span className="flex h-full items-center justify-center p-1 text-center font-mono text-[0.6875rem] uppercase text-muted-foreground">
            {title}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="row-title">{title}</p>
        <p className="row-sub">{meta}</p>
        {entry.notes && (
          <p className="mt-0.5 line-clamp-1 text-[0.8125rem] leading-snug text-muted-foreground">
            {entry.notes}
          </p>
        )}
      </div>
      {score !== undefined && (
        <span className="flex shrink-0 items-baseline gap-1 font-mono text-[0.6875rem] text-muted-foreground">
          <MediaScore score={score * 10} className="text-[0.8125rem]" />
          <span>/10</span>
        </span>
      )}
    </Link>
  );
}
