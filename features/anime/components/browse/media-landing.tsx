import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SourceErrorPanel } from "@/components/ui/source-error";
import {
  getCountryLanding,
  getDecadeLanding,
  getFormatLanding,
  getSourceLanding,
  getYearLanding,
  type FacetLanding,
} from "@/features/anime/anime-queries";
import {
  parseCountryLanding,
  parseDecadeLanding,
  parseFormatLanding,
  parseSourceLanding,
  parseYearLanding,
} from "@/features/anime/lib/landings";
import { safeRead } from "@/features/anime/lib/safe-read";

import { EmptyState } from "../shared/empty-state";
import { MediaCard } from "../shared/media-card";
import { MediaGridSkeleton } from "../shared/media-grid";
import { SectionHeader } from "../shared/section-header";

import type { Media } from "@/features/anime/types/anime";
import type { Route } from "next";

export async function CountryLandingSection({ param }: { param: string | null }) {
  const def = parseCountryLanding(param);
  if (!def) notFound();
  const result = await safeRead(() => getCountryLanding(def.value));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  return (
    <FacetLandingPage
      title={def.label}
      description={`The highest-rated anime and manga from ${def.label}.`}
      animeHref={`/anime/top100?country=${def.param}`}
      mangaHref={`/manga/top100?country=${def.param}`}
      data={result.data}
    />
  );
}

export async function FormatLandingSection({ param }: { param: string | null }) {
  const def = parseFormatLanding(param);
  if (!def) notFound();
  const result = await safeRead(() => getFormatLanding(def.value));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  return (
    <FacetLandingPage
      title={def.label}
      description={`The highest-rated ${def.label.toLowerCase()} anime and manga on AniList.`}
      animeHref={`/anime/top100?format=${def.param}`}
      mangaHref={`/manga/top100?format=${def.param}`}
      data={result.data}
    />
  );
}

export async function SourceLandingSection({ param }: { param: string | null }) {
  const def = parseSourceLanding(param);
  if (!def) notFound();
  const result = await safeRead(() => getSourceLanding(def.value));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  return (
    <FacetLandingPage
      title={def.label}
      description={`The highest-rated anime and manga originally from ${def.label.toLowerCase()} sources.`}
      animeHref={`/anime/top100?source=${def.param}`}
      mangaHref={`/manga/top100?source=${def.param}`}
      data={result.data}
    />
  );
}

export async function YearLandingSection({ param }: { param: string | null }) {
  const year = parseYearLanding(param);
  if (year === null) notFound();
  const result = await safeRead(() => getYearLanding(year));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  return (
    <FacetLandingPage
      title={String(year)}
      description={`The highest-rated anime and manga that started in ${year}.`}
      animeHref={null}
      mangaHref={null}
      data={result.data}
    />
  );
}

export async function DecadeLandingSection({ param }: { param: string | null }) {
  const decade = parseDecadeLanding(param);
  if (decade === null) notFound();
  const result = await safeRead(() => getDecadeLanding(decade));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  return (
    <FacetLandingPage
      title={`${decade}s`}
      description={`The highest-rated anime and manga that started in the ${decade}s.`}
      animeHref={`/anime/top100?decade=${decade}`}
      mangaHref={`/manga/top100?decade=${decade}`}
      extraLinks={Array.from({ length: 10 }, (_, i) => ({
        label: String(decade + i),
        href: `/year/${decade + i}`,
      }))}
      data={result.data}
    />
  );
}

function FacetLandingPage({
  title,
  description,
  animeHref,
  mangaHref,
  extraLinks,
  data,
}: {
  title: string;
  description: string;
  animeHref: string | null;
  mangaHref: string | null;
  extraLinks?: { label: string; href: string }[] | undefined;
  data: FacetLanding;
}) {
  const linkClass =
    "inline-flex min-h-9 items-center font-mono text-[0.75rem] uppercase tracking-[0.12em] text-muted-foreground underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring";

  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <header className="pb-4">
        <h1 className="display text-[clamp(2.4rem,6vw,4rem)]">{title}</h1>
        <p className="mt-4 max-w-xl text-[0.95rem] leading-7 text-pretty text-muted-foreground">
          {description}
        </p>
        {(animeHref || mangaHref || extraLinks?.length) && (
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
            {animeHref && (
              <Link
                href={animeHref as Route<string>}
                transitionTypes={["nav-forward"]}
                className={linkClass}
              >
                Browse anime →
              </Link>
            )}
            {mangaHref && (
              <Link
                href={mangaHref as Route<string>}
                transitionTypes={["nav-forward"]}
                className={linkClass}
              >
                Browse manga →
              </Link>
            )}
            {extraLinks?.map((link) => (
              <Link key={link.label} href={link.href as Route<string>} className={linkClass}>
                {link.label}
              </Link>
            ))}
          </div>
        )}
      </header>

      <div className="mt-10 space-y-12">
        <LandingGrid label="Anime" items={data.anime} priority={data.anime.length > 0} />
        <LandingGrid label="Manga" items={data.manga} priority={data.anime.length === 0} />
      </div>
    </div>
  );
}

function LandingGrid({
  label,
  items,
  priority = false,
}: {
  label: string;
  items: Media[];
  priority?: boolean;
}) {
  return (
    <section aria-label={`${label} picks`}>
      <SectionHeader title={label} description={`${items.length} picks`} />
      {items.length > 0 ? (
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 2xl:grid-cols-6">
          {items.map((media, index) => (
            <MediaCard
              key={media.id}
              media={media}
              viewTransition
              priority={priority && index < 6}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={SearchIcon}
          title={`No ${label.toLowerCase()} found`}
          description="Try the full browse filters."
        />
      )}
    </section>
  );
}

export function MediaLandingSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <div className="shimmer h-14 w-1/2 rounded-[2px]" />
      <div className="shimmer mt-4 h-4 w-full max-w-xl rounded-[2px]" />
      <div className="mt-10 space-y-14">
        <div>
          <div className="shimmer mb-6 h-8 w-32 rounded-[2px]" />
          <MediaGridSkeleton count={12} />
        </div>
        <div>
          <div className="shimmer mb-6 h-8 w-32 rounded-[2px]" />
          <MediaGridSkeleton count={12} />
        </div>
      </div>
    </div>
  );
}
