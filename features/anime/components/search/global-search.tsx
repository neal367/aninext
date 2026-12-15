import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { ViewTransition } from "react";

import { MediaImage } from "@/components/ui/media-image";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getGlobalSearch } from "@/features/anime/anime-queries";
import { formatCount } from "@/features/anime/lib/entity-format";
import { safeRead } from "@/features/anime/lib/safe-read";
import { characterHref, collectionHref, staffHref, studioHref, userHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { EmptyState } from "../shared/empty-state";
import { MediaCard } from "../shared/media-card";
import { MediaGridSkeleton } from "../shared/media-grid";
import { SectionHeader } from "../shared/section-header";

import type { SearchPerson, SearchStudio, SearchUser } from "@/features/anime/types/anime";
import type { Route } from "next";

function matchLabel(count: number): string {
  return `${count} ${count === 1 ? "match" : "matches"}`;
}

export async function SearchResults({ query }: { query: string }) {
  const result = await safeRead(() => getGlobalSearch(query));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;

  const { anime, manga, characters, staff, studios, users } = result.data;
  const total =
    anime.length + manga.length + characters.length + staff.length + studios.length + users.length;
  if (total === 0) return <SearchEmpty query={query} />;
  const leadSection = anime.length > 0 ? "anime" : "manga";

  return (
    <div className="mt-8 space-y-12">
      {anime.length > 0 && (
        <section aria-label="Anime results">
          <SectionHeader title="Anime" description={matchLabel(anime.length)} />
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {anime.map((media, index) => (
              <MediaCard
                key={media.id}
                media={media}
                viewTransition
                priority={leadSection === "anime" && index < 5}
              />
            ))}
          </div>
        </section>
      )}

      {manga.length > 0 && (
        <section aria-label="Manga results">
          <SectionHeader title="Manga" description={matchLabel(manga.length)} />
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {manga.map((media, index) => (
              <MediaCard
                key={media.id}
                media={media}
                viewTransition
                priority={leadSection === "manga" && index < 5}
              />
            ))}
          </div>
        </section>
      )}

      {characters.length > 0 && (
        <section aria-label="Character results">
          <SectionHeader title="Characters" description={matchLabel(characters.length)} />
          <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            {characters.map((person) => (
              <SearchPersonRow
                key={person.id}
                person={person}
                href={characterHref(person.id, person.name.full)}
                transitionName={`character-image-${person.id}`}
              />
            ))}
          </div>
        </section>
      )}

      {staff.length > 0 && (
        <section aria-label="Staff results">
          <SectionHeader title="Staff" description={matchLabel(staff.length)} />
          <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            {staff.map((person) => (
              <SearchPersonRow
                key={person.id}
                person={person}
                href={staffHref(person.id, person.name.full)}
                transitionName={`staff-image-${person.id}`}
              />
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

      {users.length > 0 && (
        <section aria-label="User results">
          <SectionHeader title="Users" description={matchLabel(users.length)} />
          <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            {users.map((user) => (
              <SearchUserRow key={user.id} user={user} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function SearchUserRow({ user }: { user: SearchUser }) {
  const meta = [
    user.animeCount !== undefined ? `${formatCount(user.animeCount)} anime` : undefined,
    user.chaptersRead !== undefined && user.chaptersRead > 0
      ? `${formatCount(user.chaptersRead)} chapters`
      : undefined,
    user.minutesWatched !== undefined && user.minutesWatched > 0
      ? `${formatCount(Math.round(user.minutesWatched / 60))}h watched`
      : undefined,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link
      href={userHref(user.name)}
      transitionTypes={["nav-forward"]}
      className="group flex items-center gap-3 rounded-[2px] px-1 py-2.5 transition-colors hover:bg-surface-1/40 focus-ring"
    >
      <div className="relative size-10 shrink-0 overflow-hidden rounded-full bg-surface-2">
        {user.avatar.medium ? (
          <MediaImage
            src={user.avatar.medium}
            alt={user.name}
            fill
            sizes="40px"
            className="object-cover"
          />
        ) : (
          <span className="flex size-full items-center justify-center font-mono text-[0.875rem] text-muted-foreground">
            {user.name.charAt(0)}
          </span>
        )}
      </div>
      <div className="min-w-0">
        <p className="row-name transition-colors group-hover:text-signal">{user.name}</p>
        {meta && <p className="row-sub">{meta}</p>}
      </div>
    </Link>
  );
}

export function SearchPersonRow({
  person,
  href,
  transitionName,
}: {
  person: SearchPerson;
  href: Route<string>;
  transitionName?: string | undefined;
}) {
  const image = person.image.medium;
  const avatar = (
    <div className="relative size-10 shrink-0 overflow-hidden rounded-full bg-surface-2">
      {image ? (
        <MediaImage src={image} alt={person.name.full} fill sizes="40px" className="object-cover" />
      ) : (
        <span className="flex size-full items-center justify-center font-mono text-[0.875rem] text-muted-foreground">
          {person.name.full.charAt(0)}
        </span>
      )}
    </div>
  );

  return (
    <Link
      href={href}
      transitionTypes={["nav-forward"]}
      className="group flex items-center gap-3 rounded-[2px] px-1 py-2.5 transition-colors hover:bg-surface-1/40 focus-ring"
    >
      {transitionName && image ? (
        <ViewTransition name={transitionName} share="morph" default="none">
          {avatar}
        </ViewTransition>
      ) : (
        avatar
      )}
      <p className="row-name transition-colors group-hover:text-signal">{person.name.full}</p>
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
      href={studioHref(studio.id, studio.name)}
      transitionTypes={["nav-forward"]}
      className="group flex items-center gap-3 rounded-[2px] px-1 py-2.5 transition-colors hover:bg-surface-1/40 focus-ring"
    >
      <div className="flex size-10 shrink-0 items-center justify-center rounded-[2px] bg-surface-2 font-serif text-lg text-muted-foreground">
        {studio.name.charAt(0)}
      </div>
      <div className="min-w-0">
        <p className="row-name transition-colors group-hover:text-signal">{studio.name}</p>
        <p className="row-sub">{meta}</p>
      </div>
    </Link>
  );
}

const EMPTY_LINKS: ReadonlyArray<{ href: Route<string>; label: string }> = [
  { href: collectionHref("trending"), label: "Trending anime" },
  { href: collectionHref("top100"), label: "Top 100 anime" },
  { href: "/airing", label: "Airing schedule" },
  { href: "/rankings", label: "Seasonal rankings" },
];

export function SearchEmpty({ query }: { query?: string | undefined }) {
  return (
    <div className="mt-8 max-w-2xl">
      <EmptyState
        icon={SearchIcon}
        title={query ? `No results for “${query}”` : "Search AniNext"}
        description={
          query
            ? "Try a shorter name, a different spelling, or one of the result tabs."
            : "Find anime, manga, characters, staff, studios, and users — or start from a collection."
        }
        action={
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-mono text-[0.75rem] uppercase tracking-[0.12em]">
            {EMPTY_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "inline-flex min-h-9 items-center rounded-[2px] text-muted-foreground underline-offset-4",
                  "transition-colors hover:text-foreground hover:underline focus-ring",
                )}
              >
                {link.label}
              </Link>
            ))}
          </div>
        }
      />
    </div>
  );
}

export function SearchResultsSkeleton() {
  return (
    <div className="mt-8 space-y-12">
      <div>
        <div className="shimmer mb-6 h-8 w-32 rounded-[2px]" />
        <MediaGridSkeleton count={10} />
      </div>
    </div>
  );
}
