"use server";

import { checkBotId } from "botid/server";
import { headers } from "next/headers";
import Link from "next/link";

import { MediaImage } from "@/components/ui/media-image";
import {
  getAdvancedSearch,
  getCharacterProfile,
  getStudioProfile,
} from "@/features/anime/anime-queries";
import { formatCount } from "@/features/anime/lib/entity-format";
import { MAX_SEARCH_CHARS } from "@/features/anime/lib/filter-limits";
import { safeRead } from "@/features/anime/lib/safe-read";

import type { Route } from "next";
import type { ReactNode } from "react";

// Same fail-open BotID guard as browse-page-action: only a positive bot
// verdict refuses; missing challenge infra in dev must not block readers.
async function assertNotBot(): Promise<void> {
  const requestHeaders = await headers();
  if (!requestHeaders.has("next-action")) return;
  let isBot = false;
  try {
    isBot = (await checkBotId()).isBot;
  } catch {
    return;
  }
  if (isBot) throw new Error("Too many requests");
}

function safeQuery(value: unknown): string {
  return typeof value === "string" ? value.trim().slice(0, MAX_SEARCH_CHARS) : "";
}

function safePathname(value: unknown): string {
  return typeof value === "string" && (value.startsWith("/anime/") || value.startsWith("/manga/"))
    ? value
    : "/anime/trending";
}

function safeId(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : null;
}

/** Type-ahead options for the studio picker, rendered as navigable rows. */
export async function renderStudioOptions(
  queryRaw: unknown,
  pathnameRaw: unknown,
): Promise<ReactNode> {
  await assertNotBot();
  const query = safeQuery(queryRaw);
  const pathname = safePathname(pathnameRaw);
  if (!query) return null;

  const result = await safeRead(() => getAdvancedSearch({ query, type: "studios", page: 1 }));
  if ("error" in result)
    return <p className="text-[0.8125rem] text-muted-foreground">Search unavailable.</p>;
  const data = result.data;
  if (data.type !== "studios" || data.studios.length === 0) {
    return <p className="text-[0.8125rem] text-muted-foreground">No studios match “{query}”.</p>;
  }

  return (
    <ul className="divide-y divide-border-soft">
      {data.studios.map((studio) => (
        <li key={studio.id}>
          <Link
            href={`${pathname}?studio=${studio.id}` as Route<string>}
            className="group flex items-center gap-2.5 py-2 focus-ring"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-[2px] bg-surface-2 font-serif text-sm text-muted-foreground">
              {studio.name.charAt(0)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="row-name block truncate transition-colors group-hover:text-signal">
                {studio.name}
              </span>
              <span className="row-sub block">
                {studio.isAnimationStudio ? "Animation studio" : "Production company"}
                {studio.favourites !== undefined ? ` · ${formatCount(studio.favourites)} ♥` : ""}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Type-ahead options for the character picker, rendered as navigable rows. */
export async function renderCharacterOptions(
  queryRaw: unknown,
  pathnameRaw: unknown,
): Promise<ReactNode> {
  await assertNotBot();
  const query = safeQuery(queryRaw);
  const pathname = safePathname(pathnameRaw);
  if (!query) return null;

  const result = await safeRead(() => getAdvancedSearch({ query, type: "characters", page: 1 }));
  if ("error" in result)
    return <p className="text-[0.8125rem] text-muted-foreground">Search unavailable.</p>;
  const data = result.data;
  if (data.type !== "characters" || data.people.length === 0) {
    return <p className="text-[0.8125rem] text-muted-foreground">No characters match “{query}”.</p>;
  }

  return (
    <ul className="divide-y divide-border-soft">
      {data.people.map((person) => (
        <li key={person.id}>
          <Link
            href={`${pathname}?character=${person.id}` as Route<string>}
            className="group flex items-center gap-2.5 py-2 focus-ring"
          >
            <span className="relative size-8 shrink-0 overflow-hidden rounded-full bg-surface-2">
              {person.image.medium ? (
                <MediaImage
                  src={person.image.medium}
                  alt={person.name.full}
                  fill
                  sizes="32px"
                  className="object-cover"
                />
              ) : (
                <span className="flex size-full items-center justify-center font-mono text-[0.75rem] text-muted-foreground">
                  {person.name.full.charAt(0)}
                </span>
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="row-name block truncate transition-colors group-hover:text-signal">
                {person.name.full}
              </span>
              {person.name.native && (
                <span className="row-sub block truncate">{person.name.native}</span>
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Display name for an already-selected studio id (chip label). */
export async function resolveStudioName(idRaw: unknown): Promise<string | null> {
  await assertNotBot();
  const id = safeId(idRaw);
  if (id === null) return null;
  const result = await safeRead(() => getStudioProfile(id));
  return "data" in result ? (result.data?.name ?? null) : null;
}

/** Display name for an already-selected character id (chip label). */
export async function resolveCharacterName(idRaw: unknown): Promise<string | null> {
  await assertNotBot();
  const id = safeId(idRaw);
  if (id === null) return null;
  const result = await safeRead(() => getCharacterProfile(id));
  return "data" in result ? (result.data?.name.full ?? null) : null;
}
