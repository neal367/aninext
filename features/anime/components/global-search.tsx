import { SearchIcon } from "lucide-react";
import Link from "next/link";

import { MediaImage } from "@/components/ui/media-image";
import { Skeleton } from "@/components/ui/skeleton";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getGlobalSearch } from "@/features/anime/anime-queries";
import { formatCount } from "@/features/anime/lib/entity-format";
import { MAX_SEARCH_CHARS } from "@/features/anime/lib/filter-limits";
import { safeRead } from "@/features/anime/lib/safe-read";
import { characterHref, staffHref, studioHref } from "@/lib/routes";

import { EmptyState } from "./empty-state";
import { MediaCard } from "./media-card";
import { MediaGridSkeleton } from "./media-grid";
import { SectionHeader } from "./section-header";

import type { SearchPerson, SearchStudio } from "@/features/anime/types/anime";
import type { Route } from "next";

function matchLabel(count: number): string {
  return `${count} ${count === 1 ? "match" : "matches"}`;
}

export function SearchForm({ query, type = "all" }: { query: string; type?: string }) {
  return (
    <form
      action="/search"
      method="get"
      role="search"
      className="mt-7 flex flex-col gap-3 sm:flex-row"
    >
      {type !== "all" && <input type="hidden" name="type" value={type} />}
      <label className="relative min-w-0 flex-1">
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          type="search"
          name="q"
          defaultValue={query}
          maxLength={MAX_SEARCH_CHARS}
          placeholder="Search anime, manga, characters, staff, studios"
          aria-label="Search anime, manga, characters, staff, and studios"
          autoComplete="off"
          className="h-11 w-full rounded-[2px] border border-border-soft bg-surface-1 pl-10 pr-3 font-mono text-[0.875rem] text-foreground placeholder:text-muted-foreground focus-ring"
        />
      </label>
      <button
        type="submit"
        className="inline-flex h-11 items-center justify-center rounded-[2px] bg-signal px-5 font-mono text-[0.8125rem] uppercase tracking-[0.14em] text-white transition-colors hover:bg-signal/90 focus-ring"
      >
        Search
      </button>
    </form>
  );
}

export async function SearchResults({ query }: { query: string }) {
  const result = await safeRead(() => getGlobalSearch(query));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;

  const { anime, manga, characters, staff, studios } = result.data;
  const total = anime.length + manga.length + characters.length + staff.length + studios.length;
  if (total === 0) return <SearchEmpty query={query} />;

  return (
    <div className="mt-12 space-y-14">
      {anime.length > 0 && (
        <section aria-label="Anime results">
          <SectionHeader title="Anime" description={matchLabel(anime.length)} />
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {anime.map((media) => (
              <MediaCard key={media.id} media={media} />
            ))}
          </div>
        </section>
      )}

      {manga.length > 0 && (
        <section aria-label="Manga results">
          <SectionHeader title="Manga" description={matchLabel(manga.length)} />
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {manga.map((media) => (
              <MediaCard key={media.id} media={media} />
            ))}
          </div>
        </section>
      )}

      {characters.length > 0 && (
        <section aria-label="Character results">
          <SectionHeader title="Characters" description={matchLabel(characters.length)} />
          <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            {characters.map((person) => (
              <SearchPersonRow key={person.id} person={person} href={characterHref(person.id)} />
            ))}
          </div>
        </section>
      )}

      {staff.length > 0 && (
        <section aria-label="Staff results">
          <SectionHeader title="Staff" description={matchLabel(staff.length)} />
          <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            {staff.map((person) => (
              <SearchPersonRow key={person.id} person={person} href={staffHref(person.id)} />
            ))}
          </div>
        </section>
      )}

      {studios.length > 0 && (
        <section aria-label="Studio results">
          <SectionHeader title="Studios" description={matchLabel(studios.length)} />
          <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            {studios.map((studio) => (
              <SearchStudioRow key={studio.id} studio={studio} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function SearchPersonRow({ person, href }: { person: SearchPerson; href: Route<string> }) {
  const image = person.image.medium;

  return (
    <Link href={href} className="group flex items-center gap-3 border-b border-border-soft py-2.5">
      <div className="relative size-10 shrink-0 overflow-hidden rounded-full bg-surface-2">
        {image ? (
          <MediaImage
            src={image}
            alt={person.name.full}
            fill
            sizes="40px"
            className="object-cover"
          />
        ) : (
          <span className="flex size-full items-center justify-center font-mono text-[0.875rem] text-muted-foreground">
            {person.name.full.charAt(0)}
          </span>
        )}
      </div>
      <p className="row-name">{person.name.full}</p>
    </Link>
  );
}

export function SearchStudioRow({ studio }: { studio: SearchStudio }) {
  const meta = [
    studio.isAnimationStudio ? "Animation studio" : "Production company",
    studio.favourites !== undefined ? `${formatCount(studio.favourites)} favourites` : undefined,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link
      href={studioHref(studio.id)}
      className="group flex items-center gap-3 border-b border-border-soft py-2.5"
    >
      <div className="flex size-10 shrink-0 items-center justify-center rounded-[2px] bg-surface-2 font-serif text-lg text-muted-foreground">
        {studio.name.charAt(0)}
      </div>
      <div className="min-w-0">
        <p className="row-name">{studio.name}</p>
        <p className="row-sub">{meta}</p>
      </div>
    </Link>
  );
}

export function SearchEmpty({ query }: { query?: string | undefined }) {
  return (
    <div className="mt-12">
      <EmptyState
        icon={SearchIcon}
        title={query ? `No results for “${query}”` : "Search AniNext"}
        description={
          query
            ? "Try a shorter name or a different spelling."
            : "Find anime, manga, characters, staff, and studios."
        }
      />
    </div>
  );
}

export function SearchResultsSkeleton() {
  return (
    <div className="mt-12 space-y-12">
      <div>
        <div className="shimmer mb-6 h-8 w-32 rounded-[2px]" />
        <MediaGridSkeleton count={10} />
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}
