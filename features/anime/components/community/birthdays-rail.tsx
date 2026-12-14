import Link from "next/link";

import { MediaImage } from "@/components/ui/media-image";
import { Skeleton } from "@/components/ui/skeleton";
import { getBirthdays } from "@/features/anime/anime-queries";
import { safeRead } from "@/features/anime/lib/safe-read";
import { characterHref, staffHref } from "@/lib/routes";

import { SectionHeader } from "../shared/section-header";

import type { SearchPerson } from "@/features/anime/types/anime";
import type { Route } from "next";

export async function BirthdaysRail() {
  const result = await safeRead(() => getBirthdays());
  if ("error" in result) return null;

  const { characters, staff } = result.data;
  if (characters.length === 0 && staff.length === 0) return null;

  return (
    <section aria-label="Today's birthdays">
      <SectionHeader
        title="Today's birthdays"
        description="Characters and staff celebrating today."
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {characters.map((person) => (
          <BirthdayCard
            key={`character-${person.id}`}
            person={person}
            href={characterHref(person.id)}
            kind="Character"
          />
        ))}
        {staff.map((person) => (
          <BirthdayCard
            key={`staff-${person.id}`}
            person={person}
            href={staffHref(person.id)}
            kind="Staff"
          />
        ))}
      </div>
    </section>
  );
}

function BirthdayCard({
  person,
  href,
  kind,
}: {
  person: SearchPerson;
  href: Route<string>;
  kind: string;
}) {
  const image = person.image.medium;

  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-[2px] border border-border-soft bg-surface-1/60 p-2.5 transition-colors hover:border-signal/50 focus-ring"
    >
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
      <div className="min-w-0">
        <p className="row-name">{person.name.full}</p>
        <p className="row-sub">{kind}</p>
      </div>
    </Link>
  );
}

export function BirthdaysRailSkeleton() {
  return (
    <section aria-label="Today's birthdays">
      <div className="mb-6 border-b border-border-soft pb-4">
        <div className="shimmer h-8 w-48 rounded-[2px]" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="flex items-center gap-3 rounded-[2px] border border-border-soft p-2.5"
          >
            <Skeleton className="size-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-3/4" />
              <Skeleton className="h-2.5 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
