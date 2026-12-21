"use client";

import { ChevronDownIcon, ChevronUpIcon } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useTransition, ViewTransition } from "react";

import { Crossfade } from "@/components/ui/crossfade";
import { MediaImage } from "@/components/ui/media-image";
import { formatFormat } from "@/features/anime/lib/labels";
import { getCover, getTitle } from "@/features/anime/lib/media-helpers";
import { characterHref, mediaHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { MediaScore } from "../shared/media-score";

import type { EntityMedia, StaffRoleEdge, StaffVoiceEdge } from "@/features/anime/types/anime";

const INITIAL_CREDITS = 10;

type CreditTab = "voice" | "production";

/** First row to claim a shared morph target owns its view-transition name. */
function claimMorphName(claimed: Set<number>, id: number): boolean {
  if (claimed.has(id)) return false;
  claimed.add(id);
  return true;
}

/**
 * Staff credit browser. Voice and production credits are long lists; tabs plus
 * a ten-row first page keep the profile readable instead of stacking both
 * 24-row ledgers into one endless scroll. Tab changes run in a transition so
 * the incoming list gets the same reveal treatment as route content.
 */
export function StaffCredits({
  voice,
  production,
}: {
  voice: StaffVoiceEdge[];
  production: StaffRoleEdge[];
}) {
  "use memo";
  const hasVoice = voice.length > 0;
  const hasProduction = production.length > 0;
  const [tab, setTab] = useState<CreditTab>(hasVoice ? "voice" : "production");
  const [expandedTab, setExpandedTab] = useState<CreditTab | null>(null);
  const [, startTransition] = useTransition();

  const effectiveTab: CreditTab =
    tab === "voice" ? (hasVoice ? "voice" : "production") : hasProduction ? "production" : "voice";
  const expanded = expandedTab === effectiveTab;
  const activeItems = effectiveTab === "voice" ? voice : production;
  const activeLabel = effectiveTab === "voice" ? "voice role" : "production role";
  const visibleLimit = expanded ? activeItems.length : INITIAL_CREDITS;

  // Only the first rendered row for a media/character can own its shared
  // morph name; duplicate edges otherwise emit duplicate view-transition names.
  const visibleVoice = useMemo(() => {
    if (effectiveTab !== "voice") return [];
    const claimedMedia = new Set<number>();
    const claimedCharacters = new Set<number>();
    return voice.slice(0, visibleLimit).map((edge) => ({
      edge,
      morphCover: claimMorphName(claimedMedia, edge.node.id),
      characters: edge.characters.slice(0, 3).map((character) => ({
        character,
        morphImage: claimMorphName(claimedCharacters, character.id),
      })),
    }));
  }, [effectiveTab, visibleLimit, voice]);
  const visibleProduction = useMemo(() => {
    if (effectiveTab !== "production") return [];
    const claimedMedia = new Set<number>();
    return production.slice(0, visibleLimit).map((edge) => ({
      edge,
      morphCover: claimMorphName(claimedMedia, edge.node.id),
    }));
  }, [effectiveTab, production, visibleLimit]);

  if (!hasVoice && !hasProduction) return null;

  function select(next: CreditTab) {
    if (next === effectiveTab) return;
    startTransition(() => {
      setTab(next);
    });
  }

  return (
    <section
      aria-label="Credits"
      className="mt-8 rounded-[3px] border border-border-soft/70 bg-surface-1/15 p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 className="display text-3xl sm:text-[2.6rem]">Credits</h2>
          <p className="mt-1 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground">
            {activeItems.length} {activeItems.length === 1 ? activeLabel : `${activeLabel}s`} · most
            popular
          </p>
        </div>

        <div
          role="group"
          aria-label="Credit type"
          className="inline-flex rounded-[2px] border border-border-soft/70 bg-background/50 p-0.5"
        >
          {hasVoice && (
            <button
              type="button"
              aria-pressed={effectiveTab === "voice"}
              onClick={() => select("voice")}
              className={cn(
                "inline-flex min-h-9 items-center gap-2 rounded-[2px] px-3 font-mono text-[0.6875rem] uppercase tracking-[0.12em] transition-colors focus-ring",
                effectiveTab === "voice"
                  ? "bg-signal text-signal-foreground"
                  : "text-muted-foreground hover:text-signal",
              )}
            >
              Voice
              <span
                className={effectiveTab === "voice" ? "text-white/70" : "text-muted-foreground"}
              >
                {voice.length}
              </span>
            </button>
          )}
          {hasProduction && (
            <button
              type="button"
              aria-pressed={effectiveTab === "production"}
              onClick={() => select("production")}
              className={cn(
                "inline-flex min-h-9 items-center gap-2 rounded-[2px] px-3 font-mono text-[0.6875rem] uppercase tracking-[0.12em] transition-colors focus-ring",
                effectiveTab === "production"
                  ? "bg-signal text-signal-foreground"
                  : "text-muted-foreground hover:text-signal",
              )}
            >
              Production
              <span
                className={
                  effectiveTab === "production" ? "text-white/70" : "text-muted-foreground"
                }
              >
                {production.length}
              </span>
            </button>
          )}
        </div>
      </div>

      <Crossfade key={effectiveTab} name="staff-credits">
        <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {effectiveTab === "voice"
            ? visibleVoice.map(({ edge, morphCover, characters }, index) => (
                <VoiceCreditRow
                  key={`${edge.node.id}-${index}`}
                  edge={edge}
                  characters={characters}
                  morphCover={morphCover}
                />
              ))
            : visibleProduction.map(({ edge, morphCover }, index) => (
                <ProductionCreditRow
                  key={`${edge.node.id}-${index}`}
                  edge={edge}
                  morphCover={morphCover}
                />
              ))}
        </div>
      </Crossfade>

      {activeItems.length > INITIAL_CREDITS && (
        <button
          type="button"
          onClick={() => setExpandedTab(expanded ? null : effectiveTab)}
          className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-[2px] border border-border-soft px-3 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:border-signal/50 hover:text-signal focus-ring"
        >
          {expanded ? <ChevronUpIcon className="size-3" /> : <ChevronDownIcon className="size-3" />}
          {expanded ? "Show fewer credits" : `Show all ${activeItems.length} credits`}
        </button>
      )}
    </section>
  );
}

function CreditCover({ media, morph }: { media: EntityMedia; morph: boolean }) {
  "use memo";
  const title = getTitle(media.title);
  const cover = getCover(media.coverImage, "medium");
  const link = (
    <Link
      href={mediaHref(media)}
      transitionTypes={["nav-forward"]}
      aria-label={`Open ${title}`}
      className="relative h-16 w-11 shrink-0 overflow-hidden rounded-[2px] bg-surface-2 focus-ring"
    >
      {cover ? (
        <MediaImage
          src={cover}
          alt=""
          fill
          sizes="44px"
          className="object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
        />
      ) : (
        <span className="flex h-full items-center justify-center p-1 text-center font-mono text-[0.6875rem] uppercase text-muted-foreground">
          {title}
        </span>
      )}
    </Link>
  );
  return morph ? (
    <ViewTransition name={`media-cover-${media.id}`} share="morph" default="none">
      {link}
    </ViewTransition>
  ) : (
    link
  );
}

function creditMeta(media: EntityMedia) {
  return [media.format ? formatFormat(media.format) : undefined, media.seasonYear]
    .filter(Boolean)
    .join(" · ");
}

function VoiceCreditRow({
  edge,
  characters,
  morphCover,
}: {
  edge: StaffVoiceEdge;
  characters: {
    character: StaffVoiceEdge["characters"][number];
    morphImage: boolean;
  }[];
  morphCover: boolean;
}) {
  "use memo";
  const title = getTitle(edge.node.title);
  return (
    <div className="group flex items-center gap-3 rounded-[3px] border border-border-soft/50 bg-background/30 p-3 transition-colors hover:border-border hover:bg-surface-1/35">
      <CreditCover media={edge.node} morph={morphCover} />
      <div className="min-w-0 flex-1">
        <Link
          href={mediaHref(edge.node)}
          transitionTypes={["nav-forward"]}
          className="row-title block truncate"
        >
          {title}
        </Link>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          {characters.map(({ character, morphImage }, index) => {
            const image = character.image?.medium ?? character.image?.large;
            const avatar = (
              <span className="relative size-8 shrink-0 overflow-hidden rounded-full bg-surface-2">
                {image ? (
                  <MediaImage src={image} alt="" fill sizes="32px" className="object-cover" />
                ) : (
                  <span className="flex size-full items-center justify-center text-[0.6875rem]">
                    {character.name.full.charAt(0)}
                  </span>
                )}
              </span>
            );
            return (
              <Link
                key={`${character.id}-${index}`}
                href={characterHref(character.id, character.name.full)}
                transitionTypes={["nav-forward"]}
                className="inline-flex min-h-8 items-center gap-2 rounded-[2px] font-mono text-[0.75rem] text-muted-foreground transition-colors hover:text-signal focus-ring"
              >
                {morphImage ? (
                  <ViewTransition
                    name={`character-image-${character.id}`}
                    share="morph"
                    default="none"
                  >
                    {avatar}
                  </ViewTransition>
                ) : (
                  avatar
                )}
                <span className="max-w-36 truncate">{character.name.full}</span>
              </Link>
            );
          })}
          {edge.characters.length > 3 && (
            <span className="font-mono text-[0.6875rem] text-muted-foreground">
              +{edge.characters.length - 3}
            </span>
          )}
        </div>
        <p className="row-sub mt-1">{creditMeta(edge.node)}</p>
      </div>
      {edge.node.averageScore !== undefined && (
        <MediaScore score={edge.node.averageScore} className="shrink-0 text-xs" />
      )}
    </div>
  );
}

function ProductionCreditRow({ edge, morphCover }: { edge: StaffRoleEdge; morphCover: boolean }) {
  "use memo";
  const title = getTitle(edge.node.title);
  return (
    <div className="group flex items-center gap-3 rounded-[3px] border border-border-soft/50 bg-background/30 p-3 transition-colors hover:border-border hover:bg-surface-1/35">
      <CreditCover media={edge.node} morph={morphCover} />
      <div className="min-w-0 flex-1">
        <Link
          href={mediaHref(edge.node)}
          transitionTypes={["nav-forward"]}
          className="row-title block truncate"
        >
          {title}
        </Link>
        <p className="row-sub">{edge.staffRole}</p>
        <p className="row-sub mt-1 opacity-80">{creditMeta(edge.node)}</p>
      </div>
      {edge.node.averageScore !== undefined && (
        <MediaScore score={edge.node.averageScore} className="shrink-0 text-xs" />
      )}
    </div>
  );
}

export function StaffCreditsSkeleton() {
  return (
    <section
      className="mt-8 rounded-[3px] border border-border-soft/70 bg-surface-1/15 p-5 sm:p-7"
      aria-label="Credits"
    >
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="shimmer h-10 w-40 rounded-[2px]" />
          <div className="shimmer h-3 w-52 rounded-[2px]" />
        </div>
        <div className="shimmer h-10 w-48 rounded-[2px]" />
      </div>
      <div className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-2">
        {Array.from({ length: 10 }).map((_, index) => (
          <div
            key={index}
            className="flex items-center gap-3 rounded-[3px] border border-border-soft/50 bg-background/30 p-3"
          >
            <div className="shimmer h-16 w-11 shrink-0 rounded-[2px]" />
            <div className="flex-1 space-y-2">
              <div className="shimmer h-3.5 w-3/5 rounded-[2px]" />
              <div className="shimmer h-2.5 w-2/5 rounded-[2px]" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
