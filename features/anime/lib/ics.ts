import { animeHref } from "@/lib/routes";
import { SITE_URL } from "@/lib/site";

import { getMediaTitle } from "./media-helpers";

import type { AiringScheduleNode } from "../types/anime";

const EVENT_DURATION_SECONDS = 30 * 60;
const LINE_LIMIT = 75;

const pad2 = (value: number): string => String(value).padStart(2, "0");

function utcStamp(epochSeconds: number): string {
  const date = new Date(epochSeconds * 1000);
  return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}T${pad2(
    date.getUTCHours(),
  )}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`;
}

function escapeIcs(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function foldLine(line: string): string {
  if (line.length <= LINE_LIMIT) return line;

  const chunks: string[] = [];
  let rest = line;
  while (rest.length > LINE_LIMIT) {
    chunks.push(rest.slice(0, LINE_LIMIT));
    rest = rest.slice(LINE_LIMIT);
  }
  chunks.push(rest);
  return chunks.join("\r\n ");
}

/** A seven-day airing feed; UTC timestamps keep the events timezone-independent. */
export function airingCalendar(items: AiringScheduleNode[], now: number): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AniNext//Airing//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:AniNext airing",
  ];
  const seen = new Set<string>();

  for (const item of items) {
    const media = item.media;
    if (!media) continue;

    const key = `${media.id}-${item.episode}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const title = getMediaTitle(media);
    lines.push(
      "BEGIN:VEVENT",
      `UID:aninext-${key}@aninext`,
      `DTSTAMP:${utcStamp(now)}`,
      `DTSTART:${utcStamp(item.airingAt)}`,
      `DTEND:${utcStamp(item.airingAt + EVENT_DURATION_SECONDS)}`,
      `SUMMARY:${escapeIcs(`${title} — Episode ${item.episode}`)}`,
      `DESCRIPTION:${escapeIcs(`Episode ${item.episode} of ${title} airs on AniNext.`)}`,
      `URL:${SITE_URL}${animeHref(media.id, title)}`,
      "END:VEVENT",
    );
  }

  lines.push("END:VCALENDAR");
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}
