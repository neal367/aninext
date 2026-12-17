import Link from "next/link";

import { MediaImage } from "@/components/ui/media-image";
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

  const visibleCharacters = characters.slice(0, 4);
  const visibleStaff = staff.slice(0, 4);

  return (
    <section aria-label="Today's birthdays">
      <SectionHeader
        title="Today's birthdays"
        description="Characters and staff celebrating today."
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {visibleCharacters.map((person) => (
          <BirthdayCard
            key={`character-${person.id}`}
            person={person}
            href={characterHref(person.id, person.name.full)}
            kind="Character"
          />
        ))}
        {visibleStaff.map((person) => (
          <BirthdayCard
            key={`staff-${person.id}`}
            person={person}
            href={staffHref(person.id, person.name.full)}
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
  const image = person.image.medium ?? person.image.large;

  return (
    <Link
      href={href}
      className="group flex h-full items-center gap-3.5 rounded-[3px] border border-border-soft/50 bg-surface-1/40 p-3 transition-colors hover:border-border hover:bg-surface-1/70 focus-ring"
    >
      <div className="relative size-14 shrink-0 overflow-hidden rounded-full bg-surface-2 ring-1 ring-border-soft">
        {image ? (
          <MediaImage
            src={image}
            alt={person.name.full}
            fill
            sizes="56px"
            className="object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
          />
        ) : (
          <span className="flex size-full items-center justify-center font-mono text-[0.875rem] text-muted-foreground">
            {person.name.full.charAt(0)}
          </span>
        )}
      </div>
      <div className="min-w-0">
        <p className="row-title">{person.name.full}</p>
        <p className="row-sub">{kind}</p>
      </div>
      <span aria-hidden="true" className="ml-auto size-1.5 shrink-0 rounded-full bg-signal/70" />
    </Link>
  );
}

export function BirthdaysRailSkeleton() {
  return (
    <section aria-label="Today's birthdays">
      <div className="mb-5">
        <div className="shimmer h-8 w-48 rounded-[2px]" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div
            key={index}
            className="flex items-center gap-3.5 rounded-[3px] border border-border-soft/50 p-3"
          >
            <div className="shimmer size-14 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="shimmer h-3.5 w-3/4 rounded-[2px]" />
              <div className="shimmer h-2.5 w-1/2 rounded-[2px]" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
