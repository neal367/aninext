"use client";

import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, use } from "react";
import { browser } from "react-dom";

import { ShortcutKey } from "@/components/ui/shortcut-key";
import { collectionHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import type { Route } from "next";

/**
 * Four destinations, matching the mobile bottom bar. Secondary indexes
 * (rankings, studios, people, top 100, seasonal) live in the footer, the
 * command palette and the collection tabs — keeping the primary bar scannable
 * at every width from tablet up.
 */
const ANIME_TRENDING = collectionHref("trending");
const MANGA_TRENDING = collectionHref("trending", "MANGA");

const navItems: Array<{ href: Route; label: string; prefetch?: boolean }> = [
  { href: ANIME_TRENDING, label: "Anime" },
  { href: MANGA_TRENDING, label: "Manga" },
  { href: "/airing", label: "Airing", prefetch: false },
  { href: "/activity", label: "Community" },
];

/**
 * The active-link state reads the pathname, which is unknown while Next builds
 * the static shell of a route whose dynamic params are not yet resolved. The
 * Suspense boundary lives *inside* this Client Component (not only in the root
 * layout) so the client-side prerender sees the fallback instead of reporting
 * the hook as a blocking, unwrapped URL read.
 */
export function SiteHeader() {
  return (
    <Suspense fallback={<SiteHeaderFallback />}>
      <SiteHeaderContent />
    </Suspense>
  );
}

function isNavActive(pathname: string, href: Route): boolean {
  if (href === ANIME_TRENDING) {
    return (
      pathname === "/anime" ||
      pathname.startsWith("/anime/") ||
      pathname.startsWith("/genre/") ||
      pathname.startsWith("/tag/") ||
      pathname.startsWith("/format/") ||
      pathname.startsWith("/source/") ||
      pathname.startsWith("/country/") ||
      pathname.startsWith("/year/") ||
      pathname.startsWith("/decade/")
    );
  }
  if (href === MANGA_TRENDING) return pathname === "/manga" || pathname.startsWith("/manga/");
  if (href === "/airing") return pathname.startsWith("/airing");
  if (href === "/activity") {
    return (
      pathname.startsWith("/activity") ||
      pathname.startsWith("/threads") ||
      pathname.startsWith("/thread/") ||
      pathname.startsWith("/reviews") ||
      pathname.startsWith("/review/")
    );
  }
  return pathname.startsWith(href);
}

function SiteHeaderContent() {
  "use memo";
  // Active-link state is browser-only. `browser()` keeps this subtree out of
  // the prerender entirely, so `usePathname()` is never called while a dynamic
  // route's params are still unknown.
  use(browser("Active navigation depends on the browser's current route."));
  const pathname = usePathname();

  return (
    <header
      style={{ viewTransitionName: "site-header" }}
      className="site-header sticky top-0 z-50 border-b border-border-soft bg-background/75 backdrop-blur-2xl"
    >
      <div className="mx-auto flex h-14 w-full max-w-[1760px] items-center gap-4 px-4 sm:px-7 lg:gap-8 lg:px-10">
        <Link
          href="/"
          className="group flex shrink-0 items-baseline gap-1 focus-ring-wide"
          aria-label="AniNext home"
        >
          <span className="font-serif text-[1.35rem] leading-none tracking-[-0.03em] text-foreground">
            AniNext
          </span>
          <span
            aria-hidden="true"
            className="size-1 rounded-full bg-signal transition-transform duration-300 group-hover:scale-150"
          />
        </Link>

        <nav
          className="hidden items-center gap-4 md:flex lg:gap-6 xl:gap-7"
          aria-label="Primary navigation"
        >
          {navItems.map((item) => {
            const active = isNavActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                {...(item.prefetch !== undefined ? { prefetch: item.prefetch } : {})}
                {...(active ? { "aria-current": "page" as const } : {})}
                className={cn(
                  "relative whitespace-nowrap rounded-[2px] py-1 font-mono text-[0.75rem] uppercase tracking-[0.1em] transition-colors before:absolute before:-inset-x-1.5 before:-inset-y-3 before:content-[''] focus-ring lg:text-[0.8125rem] xl:tracking-[0.14em]",
                  active ? "text-signal" : "text-muted-foreground hover:text-signal",
                )}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-0.5 h-px bg-signal"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center">
          <button
            type="button"
            onClick={() => document.dispatchEvent(new CustomEvent("open-search"))}
            data-search-trigger
            aria-keyshortcuts="Control+K Meta+K /"
            className="group flex h-11 w-11 items-center justify-center gap-2 rounded-[2px] text-muted-foreground transition-colors hover:text-signal focus-ring md:h-10 md:w-auto md:justify-start md:px-0"
          >
            <SearchIcon aria-hidden="true" className="size-4 md:hidden" strokeWidth={1.5} />
            <span className="hidden h-9 items-center gap-2 rounded-full border border-border-soft bg-surface-1/60 px-3 text-[0.8125rem] text-muted-foreground transition-colors group-hover:border-signal/60 group-hover:text-signal md:inline-flex md:w-44 lg:w-56 xl:w-64">
              <SearchIcon aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.5} />
              <span className="flex-1 truncate text-left">Search…</span>
              <ShortcutKey className="shrink-0 text-muted-foreground transition-colors group-hover:text-signal" />
            </span>
            <span className="sr-only">Search anime, manga, people, and studios</span>
          </button>
        </div>
      </div>
    </header>
  );
}

/**
 * Static header for the prerender and the first hydration pass. It intentionally
 * has no active state: showing the four links and the search affordance beats a
 * blank 56px bar while the pathname read resolves.
 */
export function SiteHeaderFallback() {
  return (
    <header
      style={{ viewTransitionName: "site-header" }}
      className="site-header sticky top-0 z-50 border-b border-border-soft bg-background/75 backdrop-blur-2xl"
    >
      <div className="mx-auto flex h-14 w-full max-w-[1760px] items-center gap-4 px-4 sm:px-7 lg:gap-8 lg:px-10">
        <Link
          href="/"
          className="flex shrink-0 items-baseline gap-1 rounded-[2px] focus-ring-wide"
          aria-label="AniNext home"
        >
          <span className="font-serif text-[1.35rem] leading-none tracking-[-0.03em] text-foreground">
            AniNext
          </span>
          <span aria-hidden="true" className="size-1 rounded-full bg-signal" />
        </Link>

        <nav
          className="hidden items-center gap-4 md:flex lg:gap-6 xl:gap-7"
          aria-label="Primary navigation"
        >
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-[2px] py-1 font-mono text-[0.75rem] uppercase tracking-[0.1em] text-muted-foreground transition-colors hover:text-signal focus-ring lg:text-[0.8125rem] xl:tracking-[0.14em]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center">
          <Link
            href="/search"
            aria-label="Search anime, manga, people, and studios"
            className="flex h-11 w-11 items-center justify-center gap-2 rounded-[2px] text-muted-foreground transition-colors hover:text-signal focus-ring md:h-10 md:w-auto md:justify-start md:px-0"
          >
            <SearchIcon aria-hidden="true" className="size-4 md:hidden" strokeWidth={1.5} />
            <span className="hidden h-9 items-center gap-2 rounded-full border border-border-soft bg-surface-1/60 px-3 text-[0.8125rem] text-muted-foreground transition-colors group-hover:border-signal/60 group-hover:text-signal md:inline-flex md:w-44 lg:w-56 xl:w-64">
              <SearchIcon aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.5} />
              <span className="flex-1 truncate text-left">Search…</span>
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
