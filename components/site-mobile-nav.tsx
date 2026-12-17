"use client";

import {
  BookOpenIcon,
  CalendarDaysIcon,
  CompassIcon,
  HouseIcon,
  MessageSquareIcon,
  SearchIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, use } from "react";
import { browser } from "react-dom";

import { collectionHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

import type { Route } from "next";

const ANIME_TRENDING = collectionHref("trending");
const MANGA_TRENDING = collectionHref("trending", "MANGA");

const items: Array<{ href: Route; label: string; icon: typeof CompassIcon; prefetch?: boolean }> = [
  { href: "/", label: "Home", icon: HouseIcon },
  { href: ANIME_TRENDING, label: "Anime", icon: CompassIcon },
  { href: MANGA_TRENDING, label: "Manga", icon: BookOpenIcon },
  { href: "/activity", label: "Community", icon: MessageSquareIcon },
  { href: "/airing", label: "Airing", icon: CalendarDaysIcon, prefetch: false },
];

export function SiteMobileNav() {
  return (
    <Suspense fallback={<SiteMobileNavFallback />}>
      <SiteMobileNavContent />
    </Suspense>
  );
}

function MobileNavShell({ children }: { children: React.ReactNode }) {
  return (
    <nav
      aria-label="Mobile navigation"
      style={{ viewTransitionName: "site-mobile-nav" }}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border-soft bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-2xl md:hidden"
    >
      {/* Auto-basis flex columns let longer labels (Community) take the space
          they need without overlapping shorter neighbours. */}
      <div className="mx-auto flex h-16 max-w-md px-2">{children}</div>
    </nav>
  );
}

function SiteMobileNavFallback() {
  return (
    <MobileNavShell>
      {items.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className="flex-auto flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-[2px] font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground transition-colors hover:text-signal focus-ring"
        >
          <Icon aria-hidden="true" className="size-4" strokeWidth={1.4} />
          {label}
        </Link>
      ))}
      <Link
        href="/search"
        aria-label="Search anime, manga, people, and studios"
        className="flex-auto flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-[2px] font-mono text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground transition-colors hover:text-signal focus-ring"
      >
        <SearchIcon aria-hidden="true" className="size-4" strokeWidth={1.4} />
        Search
      </Link>
    </MobileNavShell>
  );
}

function SiteMobileNavContent() {
  "use memo";
  use(browser("Active navigation depends on the browser's current route."));
  const pathname = usePathname();

  const isActive = (href: Route) => {
    if (href === "/") return pathname === "/";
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
    if (href === "/activity") {
      return (
        pathname.startsWith("/activity") ||
        pathname.startsWith("/threads") ||
        pathname.startsWith("/thread/") ||
        pathname.startsWith("/reviews") ||
        pathname.startsWith("/review/")
      );
    }
    if (href === "/airing") return pathname.startsWith("/airing");
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const searchActive = pathname.startsWith("/search");

  return (
    <MobileNavShell>
      {items.map(({ href, label, icon: Icon, prefetch }) => {
        const active = isActive(href);
        return (
          <Link
            key={href}
            href={href}
            {...(prefetch !== undefined ? { prefetch } : {})}
            {...(active ? { "aria-current": "page" as const } : {})}
            className={cn(
              "relative flex-auto flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-[2px] font-mono text-[0.6875rem] uppercase tracking-[0.08em] transition-colors focus-ring",
              active ? "text-signal" : "text-muted-foreground hover:text-signal",
            )}
          >
            {active && <span aria-hidden="true" className="absolute top-0 h-px w-7 bg-signal" />}
            <Icon aria-hidden="true" className="size-4" strokeWidth={active ? 1.8 : 1.4} />
            {label}
          </Link>
        );
      })}
      <button
        type="button"
        onClick={() => document.dispatchEvent(new CustomEvent("open-search"))}
        data-search-trigger
        aria-label="Search anime, manga, people, and studios"
        aria-keyshortcuts="Control+K Meta+K /"
        {...(searchActive ? { "aria-current": "page" as const } : {})}
        className={cn(
          "relative flex-auto flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-[2px] font-mono text-[0.6875rem] uppercase tracking-[0.08em] transition-colors focus-ring",
          searchActive ? "text-signal" : "text-muted-foreground hover:text-signal",
        )}
      >
        {searchActive && <span aria-hidden="true" className="absolute top-0 h-px w-7 bg-signal" />}
        <SearchIcon aria-hidden="true" className="size-4" strokeWidth={searchActive ? 1.8 : 1.4} />
        Search
      </button>
    </MobileNavShell>
  );
}
