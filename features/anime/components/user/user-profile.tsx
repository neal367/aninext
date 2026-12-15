import { ActivityIcon, CalendarIcon, ExternalLinkIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { RevealSuspense } from "@/components/ui/crossfade";
import { JsonLd } from "@/components/ui/json-ld";
import { MediaImage } from "@/components/ui/media-image";
import { Skeleton } from "@/components/ui/skeleton";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getUserProfile } from "@/features/anime/anime-queries";
import { formatCount } from "@/features/anime/lib/entity-format";
import { userJsonLd } from "@/features/anime/lib/json-ld";
import { isSafeExternalUrl, stripHtml } from "@/features/anime/lib/media-helpers";
import { formatReviewDate } from "@/features/anime/lib/review-format";
import { safeRead } from "@/features/anime/lib/safe-read";
import { type UserListParams } from "@/features/anime/lib/user-profile";
import {
  characterHref,
  staffHref,
  studioHref,
  userActivityHref,
  userFavouritesHref,
} from "@/lib/routes";

import { DetailAnchorNav } from "../detail/detail-anchor-nav";
import { MediaCard } from "../shared/media-card";
import { SectionHeader } from "../shared/section-header";
import { UserCustomListsSection, UserCustomListsSkeleton } from "./user-custom-lists";
import { UserInsightsSection, UserInsightsSkeleton } from "./user-insights";
import { UserListsSection, UserListsSkeleton } from "./user-lists";

import type {
  Media,
  SearchPerson,
  SearchStudio,
  UserFavourites,
  UserProfile as UserProfileData,
  UserStats,
} from "@/features/anime/types/anime";
import type { Route } from "next";

export async function UserProfileSection({
  name,
  listParams,
}: {
  name: string | null;
  listParams: UserListParams;
}) {
  if (name === null) notFound();

  const result = await safeRead(() => getUserProfile(name));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  if (!result.data) notFound();

  return <UserProfile user={result.data} listParams={listParams} />;
}

export function UserProfile({
  user,
  listParams,
}: {
  user: UserProfileData;
  listParams: UserListParams;
}) {
  const about = stripHtml(user.about);
  const joined = formatReviewDate(user.createdAt);
  const hasFavourites =
    user.favourites.anime.length > 0 ||
    user.favourites.manga.length > 0 ||
    user.favourites.characters.length > 0 ||
    user.favourites.staff.length > 0 ||
    user.favourites.studios.length > 0;
  const site = isSafeExternalUrl(user.siteUrl) ? user.siteUrl : undefined;
  const avatar = user.avatar.large ?? user.avatar.medium;
  const banner = user.bannerImage;

  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <JsonLd data={userJsonLd(user)} />

      <section aria-label="Profile">
        <div className="relative h-40 overflow-hidden rounded-[2px] bg-surface-2 sm:h-56">
          {banner ? (
            <MediaImage
              src={banner}
              alt=""
              fill
              priority
              sizes="(min-width: 1200px) 1200px, 100vw"
              className="object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-surface-2 via-surface-1 to-background" />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/95 via-background/30 to-transparent" />
        </div>

        <div className="relative -mt-14 flex flex-col gap-5 px-1 sm:-mt-16 sm:flex-row sm:items-end sm:gap-6">
          <div className="relative size-28 shrink-0 overflow-hidden rounded-full border-4 border-background bg-surface-2 sm:size-32">
            {avatar ? (
              <MediaImage
                src={avatar}
                alt={user.name}
                fill
                priority
                sizes="128px"
                className="object-cover"
              />
            ) : (
              <span className="flex size-full items-center justify-center font-serif text-4xl text-muted-foreground">
                {user.name.charAt(0)}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1 pb-1">
            <p className="font-mono text-[0.75rem] uppercase tracking-[0.16em] text-signal">
              AniList profile
            </p>
            <h1 className="display mt-1 text-[clamp(2.4rem,6vw,4rem)]">{user.name}</h1>

            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground">
              {joined && (
                <span className="flex items-center gap-1.5">
                  <CalendarIcon aria-hidden="true" className="size-3" />
                  Joined {joined}
                </span>
              )}
              {site && (
                <a
                  href={site}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-signal focus-ring"
                >
                  <ExternalLinkIcon aria-hidden="true" className="size-3" />
                  Open on AniList
                </a>
              )}
              <Link
                href={userActivityHref(user.name)}
                className="inline-flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-signal focus-ring"
              >
                <ActivityIcon aria-hidden="true" className="size-3" />
                Recent activity
              </Link>
            </div>
          </div>
        </div>

        {about && (
          <p className="mt-4 line-clamp-6 max-w-3xl px-1 text-[0.95rem] leading-7 text-muted-foreground">
            {about}
          </p>
        )}
      </section>

      <DetailAnchorNav
        items={[
          { id: "statistics", label: "Statistics" },
          { id: "lists", label: "Lists" },
          ...(hasFavourites ? [{ id: "favourites", label: "Favourites" }] : []),
        ]}
      />

      <section
        id="statistics"
        aria-label="Statistics"
        className="mt-10 grid scroll-mt-32 gap-4 sm:grid-cols-2"
      >
        <StatCard title="Anime" stats={user.statistics.anime} kind="anime" />
        <StatCard title="Manga" stats={user.statistics.manga} kind="manga" />
      </section>

      <RevealSuspense fallback={<UserInsightsSkeleton />}>
        <UserInsightsSection name={user.name} />
      </RevealSuspense>

      <RevealSuspense fallback={<UserListsSkeleton />}>
        <UserListsSection name={user.name} params={listParams} />
      </RevealSuspense>

      <RevealSuspense fallback={<UserCustomListsSkeleton />}>
        <UserCustomListsSection name={user.name} />
      </RevealSuspense>

      <Favourites name={user.name} favourites={user.favourites} />
    </div>
  );
}

function StatCard({
  title,
  stats,
  kind,
}: {
  title: string;
  stats: UserStats;
  kind: "anime" | "manga";
}) {
  const score = stats.meanScore > 0 ? (stats.meanScore / 10).toFixed(1) : "—";
  const days = stats.minutesWatched !== undefined ? Math.round(stats.minutesWatched / 1440) : 0;
  const items =
    kind === "anime"
      ? [
          { label: "Entries", value: formatCount(stats.count) ?? "0" },
          { label: "Mean score", value: score },
          { label: "Days watched", value: formatCount(days) ?? "0" },
          { label: "Episodes", value: formatCount(stats.episodesWatched) ?? "0" },
        ]
      : [
          { label: "Entries", value: formatCount(stats.count) ?? "0" },
          { label: "Mean score", value: score },
          { label: "Chapters read", value: formatCount(stats.chaptersRead) ?? "0" },
          { label: "Volumes read", value: formatCount(stats.volumesRead) ?? "0" },
        ];

  return (
    <div className="rounded-[2px] border border-border-soft bg-surface-1/40 p-5">
      <p className="font-serif text-xl leading-none">{title}</p>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4">
        {items.map((item) => (
          <div key={item.label}>
            <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
              {item.label}
            </dt>
            <dd className="mt-1 font-serif text-2xl tabular-nums text-foreground">{item.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Favourites({ name, favourites }: { name: string; favourites: UserFavourites }) {
  const hasPeople =
    favourites.characters.length > 0 ||
    favourites.staff.length > 0 ||
    favourites.studios.length > 0;

  if (favourites.anime.length === 0 && favourites.manga.length === 0 && !hasPeople) {
    return null;
  }

  return (
    <section id="favourites" aria-label="Favourites" className="scroll-mt-32 pt-12">
      <SectionHeader
        title="Favourites"
        action={
          <Link
            href={userFavouritesHref(name)}
            className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
          >
            View all
          </Link>
        }
      />

      {favourites.anime.length > 0 && <FavouriteMedia title="Anime" items={favourites.anime} />}
      {favourites.manga.length > 0 && <FavouriteMedia title="Manga" items={favourites.manga} />}

      {hasPeople && (
        <div className="mt-10 grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
          {favourites.characters.length > 0 && (
            <FavouritePeople
              title="Characters"
              items={favourites.characters}
              href={characterHref}
            />
          )}
          {favourites.staff.length > 0 && (
            <FavouritePeople title="Staff" items={favourites.staff} href={staffHref} />
          )}
          {favourites.studios.length > 0 && <FavouriteStudios items={favourites.studios} />}
        </div>
      )}
    </section>
  );
}

function FavouriteMedia({ title, items }: { title: string; items: Media[] }) {
  return (
    <div className="mt-8">
      <h3 className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-muted-foreground">
        {title}
      </h3>
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {items.slice(0, 5).map((media) => (
          <MediaCard key={media.id} media={media} viewTransition />
        ))}
      </div>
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
  href: (id: number, name: string) => Route<string>;
}) {
  return (
    <div>
      <h3 className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-muted-foreground">
        {title}
      </h3>
      <div className="mt-3 space-y-0.5">
        {items.slice(0, 6).map((person) => (
          <Link
            key={person.id}
            href={href(person.id, person.name.full)}
            className="group flex items-center gap-3 py-2.5 focus-ring"
          >
            <div className="relative size-9 shrink-0 overflow-hidden rounded-full bg-surface-2">
              {person.image.medium ? (
                <MediaImage
                  src={person.image.medium}
                  alt={person.name.full}
                  fill
                  sizes="36px"
                  className="object-cover"
                />
              ) : (
                <span className="flex size-full items-center justify-center font-mono text-[0.8125rem] text-muted-foreground">
                  {person.name.full.charAt(0)}
                </span>
              )}
            </div>
            <p className="row-name transition-colors group-hover:text-signal">{person.name.full}</p>
          </Link>
        ))}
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
        {items.slice(0, 6).map((studio) => (
          <Link
            key={studio.id}
            href={studioHref(studio.id, studio.name)}
            className="group flex items-center gap-3 py-2.5 focus-ring"
          >
            <div className="flex size-9 shrink-0 items-center justify-center rounded-[2px] bg-surface-2 font-serif text-base text-muted-foreground">
              {studio.name.charAt(0)}
            </div>
            <div className="min-w-0">
              <p className="row-name transition-colors group-hover:text-signal">{studio.name}</p>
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

export function UserProfileSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="shimmer h-40 rounded-[2px] sm:h-56" />
      <div className="relative -mt-14 flex items-end gap-6 px-1 sm:-mt-16">
        <div className="shimmer size-28 shrink-0 rounded-full border-4 border-background sm:size-32" />
        <div className="flex-1 space-y-3 pb-2">
          <div className="shimmer h-3 w-24 rounded-[2px]" />
          <div className="shimmer h-12 w-1/2 rounded-[2px]" />
          <div className="shimmer h-3 w-40 rounded-[2px]" />
        </div>
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
      <UserInsightsSkeleton />
      <UserListsSkeleton />
    </div>
  );
}
