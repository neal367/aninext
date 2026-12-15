import Link from "next/link";

import { FILTER_ADULT_GENRES } from "@/features/anime/lib/filter-constants";
import { genreHref } from "@/lib/routes";

export function visibleGenres(genres: string[]): string[] {
  return genres.filter((genre) => !FILTER_ADULT_GENRES.some((adultGenre) => adultGenre === genre));
}

export function GenreList({ genres }: { genres: string[] }) {
  const visible = visibleGenres(genres);
  if (visible.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-x-4 gap-y-2">
      {visible.map((genre) => (
        <Link
          key={genre}
          href={genreHref(genre)}
          className="inline-flex min-h-8 items-center font-mono text-[0.8125rem] uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-signal"
        >
          {genre}
        </Link>
      ))}
    </div>
  );
}
