import Link from "next/link";

import { collectionHref } from "@/lib/routes";

import type { Route } from "next";

const links: Array<{ href: Route; label: string }> = [
  { href: collectionHref("trending"), label: "Anime" },
  { href: collectionHref("trending", "MANGA"), label: "Manga" },
  { href: "/airing", label: "Airing" },
  { href: "/activity", label: "Community" },
  { href: "/reviews", label: "Reviews" },
  { href: "/threads", label: "Threads" },
  { href: "/rankings", label: "Rankings" },
  { href: collectionHref("top100"), label: "Top 100" },
  { href: "/studio/top", label: "Studios" },
  { href: "/character/top", label: "Characters" },
  { href: "/staff/top", label: "Staff" },
];

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border-soft pb-20 md:pb-0">
      <div className="mx-auto flex w-full max-w-[1760px] flex-col gap-8 px-4 py-10 sm:px-7 lg:flex-row lg:items-end lg:justify-between lg:px-10">
        <div>
          <Link
            href="/"
            className="inline-flex items-baseline gap-1 rounded-[2px] font-serif text-2xl leading-none tracking-[-0.03em] text-foreground focus-ring"
          >
            AniNext
            <span aria-hidden="true" className="size-1 rounded-full bg-signal" />
          </Link>
          <p className="mt-3 max-w-xs text-xs leading-6 text-muted-foreground">
            A quiet index of anime and manga. Data by AniList.
          </p>
        </div>

        <nav aria-label="Footer" className="flex max-w-2xl flex-wrap gap-x-6 gap-y-1 sm:gap-x-7">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex min-h-9 items-center rounded-[2px] font-mono text-[0.75rem] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground focus-ring"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>

      <div className="border-t border-border-soft">
        <div className="mx-auto flex w-full max-w-[1760px] items-center justify-between gap-4 px-4 py-4 sm:px-7 lg:px-10">
          <p className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-muted-foreground">
            © 2026 AniNext
          </p>
          <p className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-muted-foreground">
            Not affiliated with AniList
          </p>
        </div>
      </div>
    </footer>
  );
}
