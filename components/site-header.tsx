"use client";

import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, use } from "react";
import { browser } from "react-dom";

import { cn } from "@/lib/utils";

import type { Route } from "next";

const navItems: Array<{ href: Route; label: string; prefetch?: boolean }> = [
  { href: "/anime/trending", label: "Anime" },
  { href: "/anime/top100", label: "Top 100" },
  { href: "/manga/trending", label: "Manga" },
  { href: "/studio/top", label: "Studios" },
  { href: "/activity", label: "Community" },
  { href: "/reviews", label: "Reviews" },
  { href: "/rankings", label: "Rankings" },
  { href: "/airing", label: "Airing", prefetch: false },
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

function SiteHeaderContent() {
  "use memo";
  // Active-link state is browser-only. `browser()` keeps this subtree out of
  // the prerender entirely, so `usePathname()` is never called while a dynamic
  // route's params are still unknown.
  use(browser("Active navigation depends on the browser's current route."));
  const pathname = usePathname();

  const isActive = (href: Route) => {
    if (href === "/airing") return pathname.startsWith("/airing");
    if (href === "/manga/trending") return pathname.startsWith("/manga");
    if (href === "/studio/top") return pathname.startsWith("/studio/");
    if (href === "/activity")
      return (
        pathname.startsWith("/activity") ||
        pathname.startsWith("/threads") ||
        pathname.startsWith("/thread/")
      );
    if (href === "/reviews") {
      return pathname.startsWith("/reviews") || pathname.startsWith("/review/");
    }
    return pathname.startsWith(href) || (href === "/anime/trending" && pathname === "/anime");
  };

  return (
    <header
      style={{ viewTransitionName: "site-header" }}
      className="sticky top-0 z-50 border-b border-border-soft bg-background/75 backdrop-blur-2xl"
    >
      <div className="mx-auto flex h-14 w-full max-w-[1760px] items-center gap-8 px-4 sm:px-7 lg:px-10">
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

        <nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              {...(item.prefetch !== undefined ? { prefetch: item.prefetch } : {})}
              {...(isActive(item.href) ? { "aria-current": "page" as const } : {})}
              className={cn(
                "relative py-1 font-mono text-[0.875rem] uppercase tracking-[0.16em] transition-colors before:absolute before:-inset-x-1.5 before:-inset-y-2.5 before:content-['']",
                isActive(item.href)
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
              {isActive(item.href) && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-0.5 h-px bg-signal"
                />
              )}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center">
          <button
            type="button"
            onClick={() => document.dispatchEvent(new CustomEvent("open-search"))}
            aria-label="Search anime, manga, people, and studios"
            aria-keyshortcuts="Control+K Meta+K"
            className="group flex h-9 items-center gap-2.5 rounded-sm px-2 text-muted-foreground transition-colors hover:text-foreground focus-ring"
          >
            <SearchIcon aria-hidden="true" className="size-4 md:hidden" strokeWidth={1.5} />
            <span className="hidden h-9 w-60 items-center gap-2 rounded-full border border-border-soft bg-surface-1/60 px-3 text-[0.8125rem] text-muted-foreground transition-colors group-hover:border-signal/60 group-hover:text-foreground md:inline-flex lg:w-72">
              <SearchIcon aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.5} />
              <span className="flex-1 text-left">Search anime, people, studios…</span>
              <kbd className="font-mono text-[0.75rem] tracking-[0.12em] text-muted-foreground transition-colors group-hover:text-muted-foreground">
                ⌘K
              </kbd>
            </span>
            <kbd className="hidden font-mono text-[0.8125rem] tracking-[0.12em] text-muted-foreground transition-colors group-hover:text-muted-foreground sm:inline md:hidden">
              ⌘K
            </kbd>
          </button>
        </div>
      </div>
    </header>
  );
}

export function SiteHeaderFallback() {
  return (
    <header
      style={{ viewTransitionName: "site-header" }}
      className="sticky top-0 z-50 border-b border-border-soft bg-background/75 backdrop-blur-2xl"
      aria-hidden
    >
      <div className="mx-auto h-14 w-full max-w-[1760px] px-4 sm:px-7 lg:px-10" />
    </header>
  );
}
