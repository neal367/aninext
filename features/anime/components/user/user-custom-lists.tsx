import { ListOrderedIcon } from "lucide-react";
import Link from "next/link";

import { MediaImage } from "@/components/ui/media-image";
import { Skeleton } from "@/components/ui/skeleton";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getUserCustomLists } from "@/features/anime/anime-queries";
import { formatFuzzyDate } from "@/features/anime/lib/entity-format";
import { formatFormat } from "@/features/anime/lib/labels";
import { getCover, getTitle } from "@/features/anime/lib/media-helpers";
import { safeRead } from "@/features/anime/lib/safe-read";
import { mediaHref } from "@/lib/routes";

import { MediaScore } from "../shared/media-score";
import { SectionHeader } from "../shared/section-header";

import type { MediaType, UserListEntry, UserListGroup } from "@/features/anime/types/anime";

export async function UserCustomListsSection({ name }: { name: string }) {
  const [animeResult, mangaResult] = await Promise.all([
    safeRead(() => getUserCustomLists(name, "ANIME")),
    safeRead(() => getUserCustomLists(name, "MANGA")),
  ]);

  const anime = "data" in animeResult ? animeResult.data : null;
  const manga = "data" in mangaResult ? mangaResult.data : null;
  if (!anime && !manga) {
    if ("error" in animeResult) return <SourceErrorPanel info={animeResult.error} />;
    if ("error" in mangaResult) return <SourceErrorPanel info={mangaResult.error} />;
    return null;
  }
  if (anime?.length === 0 && manga?.length === 0) return null;

  return (
    <section id="custom-lists" aria-label="Custom lists" className="rule scroll-mt-32 pt-12">
      <SectionHeader title="Custom lists" />
      {anime && anime.length > 0 && <CustomGroups title="Anime" groups={anime} mediaType="ANIME" />}
      {manga && manga.length > 0 && <CustomGroups title="Manga" groups={manga} mediaType="MANGA" />}
    </section>
  );
}

function CustomGroups({
  title,
  groups,
  mediaType,
}: {
  title: string;
  groups: UserListGroup[];
  mediaType: MediaType;
}) {
  return (
    <div className="mt-8">
      <h3 className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-muted-foreground">
        {title}
      </h3>
      <div className="mt-4 space-y-8">
        {groups.map((group) => (
          <div key={group.name}>
            <p className="flex items-baseline gap-3">
              <span className="flex items-center gap-1.5 font-serif text-lg text-foreground">
                <ListOrderedIcon aria-hidden="true" className="size-4 text-signal" />
                {group.name}
              </span>
              <span className="font-mono text-[0.6875rem] tabular-nums text-muted-foreground">
                {group.entries.length}
              </span>
            </p>
            <div className="mt-2 divide-y divide-border-soft border-t border-border-soft">
              {group.entries.slice(0, 10).map((entry) => (
                <CustomEntryRow key={entry.id} entry={entry} mediaType={mediaType} />
              ))}
            </div>
            {group.entries.length > 10 && (
              <p className="mt-2 font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground">
                +{group.entries.length - 10} more
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function CustomEntryRow({ entry, mediaType }: { entry: UserListEntry; mediaType: MediaType }) {
  const media = entry.media;
  if (!media) return null;

  const title = getTitle(media.title);
  const cover = getCover(media.coverImage, "medium");
  const total = mediaType === "ANIME" ? media.episodes : media.chapters;
  const unit = mediaType === "ANIME" ? "episodes" : "chapters";
  const started = formatFuzzyDate(entry.startedAt);
  const completed = formatFuzzyDate(entry.completedAt);
  const dateRange = started && completed ? `${started} – ${completed}` : (completed ?? started);
  const repeat =
    entry.repeat !== undefined && entry.repeat > 0
      ? `${mediaType === "ANIME" ? "Rewatched" : "Reread"} ×${entry.repeat}`
      : undefined;
  const meta = [
    media.format ? formatFormat(media.format) : undefined,
    total ? `${entry.progress} / ${total} ${unit}` : `${entry.progress} ${unit}`,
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
          <MediaImage src={cover} alt={title} fill sizes="44px" className="object-cover" />
        ) : (
          <span className="flex h-full items-center justify-center p-1 text-center font-mono text-[0.625rem] uppercase text-muted-foreground">
            {title}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="row-title">{title}</p>
        <p className="row-sub">{meta}</p>
        {entry.notes && <p className="row-sub mt-0.5 line-clamp-1 italic">{entry.notes}</p>}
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

export function UserCustomListsSkeleton() {
  return (
    <section id="custom-lists" aria-label="Custom lists" className="rule scroll-mt-32 pt-12">
      <div className="mb-6 border-b border-border-soft pb-4">
        <div className="shimmer h-8 w-40 rounded-[2px]" />
      </div>
      <div className="mt-2 divide-y divide-border-soft">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 py-3">
            <Skeleton className="h-16 w-11 shrink-0" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-1/2" />
              <Skeleton className="h-2.5 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
