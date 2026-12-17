import Link from "next/link";

import { formatFuzzyDate } from "@/features/anime/lib/entity-format";
import { formatCountry, formatSource } from "@/features/anime/lib/labels";
import { stripHtml } from "@/features/anime/lib/media-helpers";
import { staffHref } from "@/lib/routes";

import type { Media, StaffEdge } from "@/features/anime/types/anime";

function publicationRange(media: Media): string | undefined {
  const start = formatFuzzyDate(media.startDate);
  const end = formatFuzzyDate(media.endDate);
  if (start && end) return `${start} – ${end}`;
  if (start) return media.status === "RELEASING" ? `${start} – present` : start;
  return end;
}

/**
 * The full synopsis and publication facts for a manga entry. The hero clamps
 * the synopsis to three lines; this is where the complete text lives, next to
 * chapters, volumes, country, source, and the credited authors.
 */
export function MangaAbout({ media, authors }: { media: Media; authors: StaffEdge[] }) {
  const description = stripHtml(media.description);
  const details = [
    { label: "Published", value: publicationRange(media) },
    { label: "Chapters", value: media.chapters ? String(media.chapters) : undefined },
    { label: "Volumes", value: media.volumes ? String(media.volumes) : undefined },
    {
      label: "Country",
      value: media.countryOfOrigin ? formatCountry(media.countryOfOrigin) : undefined,
    },
    { label: "Source", value: media.source ? formatSource(media.source) : undefined },
  ].filter((detail) => detail.value);

  if (!description && details.length === 0 && authors.length === 0) return null;

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div>
        {description ? (
          <p className="max-w-3xl text-[0.95rem] leading-7 text-pretty text-muted-foreground">
            {description}
          </p>
        ) : (
          <p className="text-[0.95rem] leading-7 text-pretty text-muted-foreground">
            No synopsis available.
          </p>
        )}

        {authors.length > 0 && (
          <div className="mt-6">
            <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
              Authors
            </p>
            <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
              {authors.map((edge) => (
                <Link
                  key={`${edge.node.id}-${edge.role}`}
                  href={staffHref(edge.node.id, edge.node.name.full)}
                  className="group inline-flex items-baseline gap-2 focus-ring"
                >
                  <span className="font-mono text-[0.6875rem] uppercase tracking-[0.12em] text-muted-foreground">
                    {edge.role}
                  </span>
                  <span className="font-serif text-[1.05rem] text-foreground transition-colors group-hover:text-signal">
                    {edge.node.name.full}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      {details.length > 0 && (
        <dl className="grid h-fit grid-cols-2 gap-x-6 gap-y-4 lg:pl-8">
          {details.map((detail) => (
            <div key={detail.label}>
              <dt className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-muted-foreground">
                {detail.label}
              </dt>
              <dd className="mt-1 text-[0.9375rem] text-foreground">{detail.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
