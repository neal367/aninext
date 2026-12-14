"use server";

import { type } from "arktype";
import { checkBotId } from "botid/server";
import { headers } from "next/headers";

import { getPaletteSearch } from "@/features/anime/anime-queries";
import { formatCount } from "@/features/anime/lib/entity-format";
import { MAX_SEARCH_CHARS } from "@/features/anime/lib/filter-limits";
import { getMediaCover, getMediaMetaLine, getMediaTitle } from "@/features/anime/lib/media-helpers";
import { safeRead } from "@/features/anime/lib/safe-read";
import { paletteQueryInput } from "@/features/anime/lib/schemas/search";
import { characterHref, mediaHref, staffHref, studioHref, userHref } from "@/lib/routes";

import type { PaletteItem, PaletteSearchResult } from "./search-palette-types";

// Same fail-open BotID guard as the other Server Actions: only a positive bot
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

/** Type-ahead results for the command palette, grouped by entity kind. */
export async function searchPalette(queryRaw: unknown): Promise<PaletteSearchResult> {
  const parsed = paletteQueryInput(queryRaw);
  if (parsed instanceof type.errors) return { ok: true, items: [] };

  const query = parsed.trim().slice(0, MAX_SEARCH_CHARS);
  if (query.length < 2) return { ok: true, items: [] };

  await assertNotBot();
  const result = await safeRead(() => getPaletteSearch(query));
  if ("error" in result) return { ok: false };

  const { anime, manga, characters, staff, studios, users } = result.data;
  const items: PaletteItem[] = [];

  for (const media of anime.slice(0, 5)) {
    items.push({
      id: `anime-${media.id}`,
      kind: "anime",
      title: getMediaTitle(media),
      subtitle: getMediaMetaLine(media),
      image: getMediaCover(media, "medium"),
      href: mediaHref(media),
    });
  }

  for (const media of manga.slice(0, 5)) {
    items.push({
      id: `manga-${media.id}`,
      kind: "manga",
      title: getMediaTitle(media),
      subtitle: getMediaMetaLine(media),
      image: getMediaCover(media, "medium"),
      href: mediaHref(media),
    });
  }

  for (const person of characters.slice(0, 4)) {
    items.push({
      id: `character-${person.id}`,
      kind: "character",
      title: person.name.full,
      subtitle: person.name.native ?? "Character",
      image: person.image.medium,
      href: characterHref(person.id),
    });
  }

  for (const person of staff.slice(0, 4)) {
    items.push({
      id: `staff-${person.id}`,
      kind: "staff",
      title: person.name.full,
      subtitle: person.name.native ?? "Staff",
      image: person.image.medium,
      href: staffHref(person.id),
    });
  }

  for (const studio of studios.slice(0, 4)) {
    items.push({
      id: `studio-${studio.id}`,
      kind: "studio",
      title: studio.name,
      subtitle: [
        studio.isAnimationStudio ? "Animation studio" : "Production company",
        studio.favourites !== undefined
          ? `${formatCount(studio.favourites)} favourites`
          : undefined,
      ]
        .filter(Boolean)
        .join(" · "),
      href: studioHref(studio.id),
    });
  }

  for (const user of users.slice(0, 3)) {
    items.push({
      id: `user-${user.id}`,
      kind: "user",
      title: user.name,
      subtitle: "AniList profile",
      image: user.avatar.medium,
      href: userHref(user.name),
    });
  }

  return { ok: true, items };
}
