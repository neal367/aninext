import { getLocalOffsetMinutes } from "@/lib/date";

import { formatFormat } from "./labels";

import type {
  CharacterEdge,
  Media,
  MediaTitle,
  MediaCoverImage,
  MediaExternalLink,
} from "@/features/anime/types/anime";

export { formatFormat, formatSource, formatStatus } from "./labels";

const STREAMING_SITES = [
  "crunchyroll",
  "netflix",
  "hulu",
  "bilibili",
  "disney",
  "hidive",
  "prime",
  "amazon",
  "youtube",
  "funimation",
] as const;

/**
 * Every staff id appearing as a voice actor across a character list.
 *
 * The characters section claims `staff-image-${id}` morph names for its voice
 * actor portraits; the staff section must not claim the same name for the same
 * person at the same time or React View Transitions will abort.
 */
export function collectVoiceActorIds(edges: readonly CharacterEdge[]): number[] {
  const ids = new Set<number>();
  for (const edge of edges) {
    for (const actors of Object.values(edge.voiceActorsByLanguage)) {
      for (const actor of actors ?? []) ids.add(actor.id);
    }
  }
  return [...ids];
}

export function getStreamingLinks(links: MediaExternalLink[] | undefined): MediaExternalLink[] {
  if (!links) return [];
  return links.filter(
    (link) =>
      isSafeExternalUrl(link.url) &&
      (link.type === "STREAMING" ||
        STREAMING_SITES.some((site) => link.site?.toLowerCase().includes(site))),
  );
}

export function getTitle(title: MediaTitle): string {
  return title.english ?? title.romaji ?? title.userPreferred ?? "Unknown";
}

export type CoverTier = "extraLarge" | "large" | "medium";

/**
 * Pick the requested AniList size tier, falling back to the nearest smaller
 * variant before ever reaching for a larger one. With image optimization off,
 * the URL is what the browser downloads — a missing medium must not silently
 * turn a 44px thumb into an extra-large cover.
 */
export function getCover(image: MediaCoverImage, tier: CoverTier = "large"): string | undefined {
  const fallbacks: Record<CoverTier, readonly CoverTier[]> = {
    medium: ["medium", "large", "extraLarge"],
    large: ["large", "medium", "extraLarge"],
    extraLarge: ["extraLarge", "large", "medium"],
  };
  for (const candidate of fallbacks[tier]) {
    const value = image[candidate];
    if (value) return value;
  }
  return undefined;
}

export function getMediaTitle(media: Media): string {
  return getTitle(media.title);
}

export function getMediaCover(media: Media, tier?: CoverTier): string | undefined {
  return getCover(media.coverImage, tier);
}

/**
 * The one-line "TV · 2026" metadata run used under every card title.
 *
 * It reads the same in six places, so it is built once: two independent values
 * that may each be missing, joined only when both are present.
 */
export function getMediaMetaLine(media: Media): string {
  const year = media.seasonYear ?? media.startDate?.year;
  return [media.format ? formatFormat(media.format) : null, year].filter(Boolean).join(" · ");
}

export function stripHtml(value?: string): string | undefined {
  if (!value) return undefined;
  const text = value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(?:p|div|li|h[1-6])>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&hellip;/g, "…")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
  return text || undefined;
}

type AiringPhase = "upcoming" | "live" | "aired";

export function getAiringPhase(airingAt: number, now = Date.now() / 1000): AiringPhase {
  if (airingAt > now) return "upcoming";
  if (airingAt > now - 1800) return "live";
  return "aired";
}

export function formatCountdown(airingAt: number, now = Date.now() / 1000): string {
  const diff = airingAt - now;
  if (diff <= 0) return "";
  const hours = Math.floor(diff / 3600);
  const minutes = Math.floor((diff % 3600) / 60);
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return `${days}d ${hours % 24}h`;
  }
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

/** Compact timezone label, e.g. "GMT+7", "GMT-5", "GMT+5:30". Defaults to the
 * browser/visitor offset when no offset is given. */
export function getTimezoneLabel(offsetMinutes?: number): string {
  const offset =
    typeof offsetMinutes === "number" && Number.isFinite(offsetMinutes)
      ? offsetMinutes
      : getLocalOffsetMinutes();
  const sign = offset >= 0 ? "+" : "-";
  const abs = Math.abs(offset);
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  return `GMT${sign}${hours}${minutes ? `:${String(minutes).padStart(2, "0")}` : ""}`;
}

export function isSafeExternalUrl(value: string | undefined): value is string {
  if (!value) return false;

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function getFaviconUrl(url: string): string {
  try {
    const domain = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?domain=${domain}&sz=32`;
  } catch {
    return "";
  }
}
