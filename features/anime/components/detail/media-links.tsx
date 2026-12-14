import { ExternalLinkIcon } from "lucide-react";
import Image from "next/image";

import { getFaviconUrl, isSafeExternalUrl } from "@/features/anime/lib/media-helpers";

import type { MediaExternalLink } from "@/features/anime/types/anime";

/** The complete link set, beyond the streaming links already shown in the hero. */
export function MediaLinks({ links }: { links: MediaExternalLink[] | undefined }) {
  const visible = [
    ...new Map(
      (links ?? []).filter((link) => isSafeExternalUrl(link.url)).map((link) => [link.url, link]),
    ).values(),
  ];
  if (visible.length === 0) return null;

  return (
    <ul className="space-y-0.5">
      {visible.map((link) => {
        const favicon = getFaviconUrl(link.url);
        return (
          <li key={link.url}>
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-3 rounded-[2px] px-1 py-2.5 transition-colors hover:bg-surface-1/40 focus-ring"
            >
              {favicon ? (
                <Image
                  src={favicon}
                  alt=""
                  width={14}
                  height={14}
                  className="size-3.5 shrink-0 rounded-[2px]"
                  unoptimized
                />
              ) : (
                <ExternalLinkIcon aria-hidden="true" className="size-3.5 shrink-0" />
              )}
              <span className="row-title">{link.site}</span>
              {link.type && (
                <span className="ml-auto shrink-0 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-muted-foreground">
                  {link.type.toLowerCase()}
                </span>
              )}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
