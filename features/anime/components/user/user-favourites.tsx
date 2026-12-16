import { HeartIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { MediaImage } from "@/components/ui/media-image";
import { Skeleton } from "@/components/ui/skeleton";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getUserFavouritesPage } from "@/features/anime/anime-queries";
import { formatCount } from "@/features/anime/lib/entity-format";
import { safeRead } from "@/features/anime/lib/safe-read";
import { characterHref, staffHref, studioHref, userFavouritesHref, userHref } from "@/lib/routes";

import { EmptyState } from "../shared/empty-state";
import { MediaCard } from "../shared/media-card";
import { SectionHeader } from "../shared/section-header";

import type { UserFavouritesPage } from "@/features/anime/anime-queries";
import type { SearchPerson, SearchStudio } from "@/features/anime/types/anime";

export async function UserFavouritesSection({ name, page }: { name: string | null; page: number }) {
  if (name === null) notFound();

  const result = await safeRead(() => getUserFavouritesPage(name, page));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  if (!result.data) notFound();

  return <UserFavouritesPage name={name} page={page} data={result.data} />;
}

function UserFavouritesPage({
  name,
  page,
  data,
}: {
  name: string;
  page: number;
  data: UserFavouritesPage;
}) {
  const hasAny =
    data.anime.length > 0 ||
    data.manga.length > 0 ||
    data.characters.length > 0 ||
    data.staff.length > 0 ||
    data.studios.length > 0;
  const linkClass =
    "font-mono text-[0.75rem] uppercase tracking-[0.12em] underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring text-muted-foreground";

  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <Link
        href={userHref(name)}
        transitionTypes={["nav-back"]}
        className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
      >
        ← {name}
      </Link>
      <h1 className="display mt-3 text-[clamp(2.4rem,6vw,4rem)]">Favourites</h1>

      {!hasAny ? (
        <div className="mt-10">
          <EmptyState
            icon={HeartIcon}
            title="No favourites on this page"
            description="This page of favourites is empty or private."
          />
        </div>
      ) : (
        <>
          {data.anime.length > 0 && (
            <section aria-label="Favourite anime" className="mt-10">
              <SectionHeader title="Anime" />
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {data.anime.map((media) => (
                  <MediaCard key={media.id} media={media} viewTransition />
                ))}
              </div>
            </section>
          )}
          {data.manga.length > 0 && (
            <section aria-label="Favourite manga" className="mt-12">
              <SectionHeader title="Manga" />
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {data.manga.map((media) => (
                  <MediaCard key={media.id} media={media} viewTransition />
                ))}
              </div>
            </section>
          )}
          {(data.characters.length > 0 || data.staff.length > 0 || data.studios.length > 0) && (
            <div className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
              {data.characters.length > 0 && (
                <FavouritePeople title="Characters" items={data.characters} href={characterHref} />
              )}
              {data.staff.length > 0 && (
                <FavouritePeople title="Staff" items={data.staff} href={staffHref} />
              )}
              {data.studios.length > 0 && <FavouriteStudios items={data.studios} />}
            </div>
          )}
        </>
      )}

      {!(page <= 1 && !data.hasNextPage) && (
        <nav
          aria-label="Favourites pages"
          className="mt-10 flex items-center justify-between pt-4 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground"
        >
          {page > 1 ? (
            <Link
              href={userFavouritesHref(name, page - 1)}
              transitionTypes={["nav-back"]}
              className={linkClass}
            >
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span>Page {page}</span>
          {data.hasNextPage ? (
            <Link
              href={userFavouritesHref(name, page + 1)}
              transitionTypes={["nav-forward"]}
              className={linkClass}
            >
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}

function FavouritePeople({
  title,
  items,
  href,
}: {
  title: string;
  items: SearchPerson[];
  href: (id: number, name: string) => ReturnType<typeof characterHref>;
}) {
  return (
    <div>
      <h3 className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-muted-foreground">
        {title}
      </h3>
      <div className="mt-3 space-y-0.5">
        {items.map((person) => {
          const image = person.image.medium ?? person.image.large;
          return (
            <Link
              key={person.id}
              href={href(person.id, person.name.full)}
              className="group flex items-center gap-3 py-2.5 focus-ring"
            >
              <div className="relative size-11 shrink-0 overflow-hidden rounded-full bg-surface-2">
                {image ? (
                  <MediaImage
                    src={image}
                    alt={person.name.full}
                    fill
                    sizes="44px"
                    className="object-cover"
                  />
                ) : (
                  <span className="flex size-full items-center justify-center font-mono text-[0.8125rem] text-muted-foreground">
                    {person.name.full.charAt(0)}
                  </span>
                )}
              </div>
              <p className="row-name">{person.name.full}</p>
              {person.favourites !== undefined && (
                <span className="ml-auto shrink-0 font-mono text-[0.6875rem] tabular-nums text-muted-foreground">
                  {formatCount(person.favourites)} ♥
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function FavouriteStudios({ items }: { items: SearchStudio[] }) {
  return (
    <div>
      <h3 className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-muted-foreground">
        Studios
      </h3>
      <div className="mt-3 space-y-0.5">
        {items.map((studio) => (
          <Link
            key={studio.id}
            href={studioHref(studio.id, studio.name)}
            className="group flex items-center gap-3 py-2.5 focus-ring"
          >
            <div className="flex size-11 shrink-0 items-center justify-center rounded-[2px] bg-surface-2 font-serif text-base text-muted-foreground">
              {studio.name.charAt(0)}
            </div>
            <div className="min-w-0">
              <p className="row-name">{studio.name}</p>
              <p className="row-sub">
                {studio.isAnimationStudio ? "Animation studio" : "Production company"}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function UserFavouritesSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="shimmer h-4 w-24 rounded-[2px]" />
      <div className="shimmer mt-4 h-14 w-64 rounded-[2px]" />
      <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {Array.from({ length: 10 }).map((_, index) => (
          <Skeleton key={index} className="aspect-[2/3] w-full rounded-[2px]" />
        ))}
      </div>
    </div>
  );
}
