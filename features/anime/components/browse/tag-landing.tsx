import Link from "next/link";

import { collectionHref } from "@/lib/routes";

/** Static header for a `/tag/{name}` landing page; the route supplies its results boundary. */
export function TagLandingHeader({ name }: { name: string }) {
  const trending = collectionHref("trending");
  return (
    <header className="pb-4">
      <h1 className="display text-[clamp(2.4rem,6vw,4rem)]">Tagged: {name}</h1>
      <p className="mt-4 max-w-xl text-[0.95rem] leading-7 text-pretty text-muted-foreground">
        Anime carrying the “{name}” tag, ranked by what is trending now.
      </p>
      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[0.75rem] uppercase tracking-[0.12em]">
        <Link
          href={trending}
          className="inline-flex min-h-9 items-center rounded-[2px] text-muted-foreground underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring"
        >
          Browse all anime
        </Link>
        <Link
          href={`${trending}?tag=${encodeURIComponent(name)}`}
          className="inline-flex min-h-9 items-center rounded-[2px] text-muted-foreground underline-offset-4 transition-colors hover:text-signal hover:underline focus-ring"
        >
          Open with filters
        </Link>
      </div>
    </header>
  );
}
