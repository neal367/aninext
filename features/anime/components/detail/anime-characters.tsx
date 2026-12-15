"use client";

import { ChevronDownIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ViewTransition } from "react";

import { MediaImage } from "@/components/ui/media-image";
import { formatStaffLanguage } from "@/features/anime/lib/labels";
import {
  STAFF_LANGUAGES,
  type CharacterEdge,
  type StaffLanguage,
} from "@/features/anime/types/anime";
import { characterHref, staffHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { EmptyState } from "../shared/empty-state";

import type { Route } from "next";

const INITIAL_ROWS = 8;

export function AnimeCharacters({
  edges,
  castHref,
  defaultExpanded = false,
}: {
  edges: CharacterEdge[];
  /** Full paginated cast page; shown whenever the batch cap might hide rows. */
  castHref?: Route<string> | undefined;
  /** The dedicated full-cast page already promises every row on the page. */
  defaultExpanded?: boolean | undefined;
}) {
  "use memo";
  const [language, setLanguage] = useState<StaffLanguage>("JAPANESE");
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (edges.length === 0) {
    return <EmptyState icon={UsersIcon} title="No characters" />;
  }

  const availableLanguages = STAFF_LANGUAGES.filter((candidate) =>
    edges.some((edge) => (edge.voiceActorsByLanguage[candidate]?.length ?? 0) > 0),
  );
  const effectiveLanguage = availableLanguages.includes(language)
    ? language
    : (availableLanguages[0] ?? "JAPANESE");
  const visible = expanded ? edges : edges.slice(0, INITIAL_ROWS);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground">
          {edges.length} characters
        </p>
        {availableLanguages.length > 1 && (
          <div
            role="group"
            aria-label="Voice actor language"
            className="inline-flex flex-wrap rounded-[2px] bg-surface-1 p-0.5"
          >
            {availableLanguages.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={effectiveLanguage === value}
                onClick={() => setLanguage(value)}
                className={cn(
                  "min-h-8 rounded-[2px] px-2.5 font-mono text-[0.6875rem] uppercase tracking-[0.12em] transition-colors focus-ring",
                  effectiveLanguage === value
                    ? "bg-signal text-signal-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {formatStaffLanguage(value)}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-x-8 xl:grid-cols-2">
        {visible.map((edge, index) => {
          const voiceActors = edge.voiceActorsByLanguage[effectiveLanguage] ?? [];
          const voiceActor = voiceActors[0];
          const characterImage = edge.node.image.large ?? edge.node.image.medium;
          const voiceActorImage = voiceActor
            ? (voiceActor.image.large ?? voiceActor.image.medium)
            : undefined;
          return (
            <article
              key={`${edge.node.id}-${index}`}
              className="group flex items-center gap-3 rounded-[2px] px-1.5 py-3 transition-colors hover:bg-surface-1/40 sm:gap-4"
            >
              <ViewTransition name={`character-image-${edge.node.id}`} share="morph" default="none">
                <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-[2px] bg-surface-2 sm:h-24 sm:w-16">
                  {characterImage ? (
                    <MediaImage
                      src={characterImage}
                      alt={edge.node.name.full}
                      fill
                      sizes="(min-width: 640px) 64px, 56px"
                      className="object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center p-1 text-center font-mono text-[0.6875rem] uppercase text-muted-foreground">
                      {edge.node.name.full}
                    </div>
                  )}
                </div>
              </ViewTransition>

              <div className="min-w-0 flex-1">
                <Link
                  href={characterHref(edge.node.id, edge.node.name.full)}
                  transitionTypes={["nav-forward"]}
                  className="row-name block rounded-[2px] transition-colors hover:text-signal focus-ring"
                >
                  {edge.node.name.full}
                </Link>
                <p className="row-sub">{edge.role}</p>
              </div>

              <div className="flex min-w-0 shrink-0 items-center gap-2.5 sm:gap-3">
                <span className="hidden font-mono text-[0.625rem] uppercase tracking-[0.14em] text-muted-foreground sm:inline">
                  VA
                </span>
                <div className="relative size-11 shrink-0 overflow-hidden rounded-full bg-surface-2 sm:size-12">
                  {voiceActor && voiceActorImage ? (
                    <MediaImage
                      src={voiceActorImage}
                      alt={voiceActor.name.full}
                      fill
                      sizes="48px"
                      className="object-cover"
                    />
                  ) : voiceActor ? (
                    <span className="flex size-full items-center justify-center font-mono text-[0.875rem] text-muted-foreground">
                      {voiceActor.name.full.charAt(0)}
                    </span>
                  ) : (
                    <span className="flex size-full items-center justify-center font-mono text-[0.75rem] text-muted-foreground">
                      —
                    </span>
                  )}
                </div>
                <div className="min-w-0 text-right">
                  {voiceActor ? (
                    <Link
                      href={staffHref(voiceActor.id, voiceActor.name.full)}
                      transitionTypes={["nav-forward"]}
                      className="block max-w-[8.5rem] break-words rounded-[2px] font-mono text-[0.8125rem] leading-snug text-foreground transition-colors hover:text-signal focus-ring sm:max-w-[10rem]"
                    >
                      {voiceActor.name.full}
                    </Link>
                  ) : (
                    <span className="font-mono text-[0.75rem] text-muted-foreground">
                      No {formatStaffLanguage(effectiveLanguage)} VA
                    </span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {(castHref || (!defaultExpanded && !expanded && edges.length > INITIAL_ROWS)) && (
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
          {!defaultExpanded && !expanded && edges.length > INITIAL_ROWS && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="inline-flex min-h-10 items-center gap-2 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-foreground focus-ring"
            >
              <ChevronDownIcon className="size-3" />
              Show all {edges.length} characters
            </button>
          )}
          {castHref && (
            <Link
              href={castHref}
              transitionTypes={["nav-forward"]}
              className="inline-flex min-h-10 items-center font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-ring"
            >
              Full cast
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

export function AnimeCharactersSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-x-8 xl:grid-cols-2">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-1.5 py-3">
          <div className="shimmer h-20 w-14 shrink-0 rounded-[2px] sm:h-24 sm:w-16" />
          <div className="flex-1 space-y-2">
            <div className="shimmer h-3.5 w-3/4 rounded-[2px]" />
            <div className="shimmer h-2.5 w-1/3 rounded-[2px]" />
          </div>
          <div className="shimmer size-11 shrink-0 rounded-full sm:size-12" />
        </div>
      ))}
    </div>
  );
}
