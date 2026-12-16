import { animeHref } from "@/lib/routes";
import { SITE_URL } from "@/lib/site";

import { getTitle } from "./media-helpers";

import type { AiringCalendarItem } from "../types/anime";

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
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

const textEncoder = new TextEncoder();

function foldLine(line: string): string {
  // RFC 5545 limits a content line to 75 octets, excluding CRLF. The leading
  // space of a folded continuation is part of the line, so later chunks may
  // only carry 74 octets. Walk code points so a UTF-8 character (for example
  // a surrogate pair in an emoji) is never split across lines.
  const chunks: string[] = [];
  let chunk = "";
  let chunkBytes = 0;
  let limit = LINE_LIMIT;
  for (const character of line) {
    const characterBytes = textEncoder.encode(character).length;
    if (chunk.length > 0 && chunkBytes + characterBytes > limit) {
      chunks.push(chunk);
      chunk = character;
      chunkBytes = characterBytes;
      limit = LINE_LIMIT - 1;
    } else {
      chunk += character;
      chunkBytes += characterBytes;
    }
  }
  chunks.push(chunk);
  return chunks.join("\r\n ");
}

/** A seven-day airing feed; UTC timestamps keep the events timezone-independent. */
export function airingCalendar(items: AiringCalendarItem[], now: number): string {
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

    const title = getTitle(media.title);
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
