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

import { cn } from "@/lib/utils";

import type { Route } from "next";

const items: Array<{ href: Route; label: string; icon: typeof CompassIcon; prefetch?: boolean }> = [
  { href: "/", label: "Home", icon: HouseIcon },
  { href: "/anime/trending", label: "Anime", icon: CompassIcon },
  { href: "/manga/trending", label: "Manga", icon: BookOpenIcon },
  { href: "/activity", label: "Community", icon: MessageSquareIcon },
  { href: "/airing", label: "Airing", icon: CalendarDaysIcon, prefetch: false },
];

export function SiteMobileNav() {
  return (
    <Suspense fallback={null}>
      <SiteMobileNavContent />
    </Suspense>
  );
}

function SiteMobileNavContent() {
  "use memo";
  use(browser("Active navigation depends on the browser's current route."));
  const pathname = usePathname();

  const isActive = (href: Route) => {
    if (href === "/") return pathname === "/";
    if (href === "/manga/trending") return pathname.startsWith("/manga");
    if (href === "/activity") {
      return (
        pathname.startsWith("/activity") ||
        pathname.startsWith("/threads") ||
        pathname.startsWith("/thread/") ||
        pathname.startsWith("/reviews") ||
        pathname.startsWith("/review/")
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border-soft bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-2xl md:hidden"
    >
      <div className="mx-auto grid h-16 max-w-md grid-cols-6 px-2">
        {items.map(({ href, label, icon: Icon, prefetch }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              {...(prefetch !== undefined ? { prefetch } : {})}
              {...(active ? { "aria-current": "page" as const } : {})}
              className={cn(
                "relative flex min-h-11 flex-col items-center justify-center gap-0.5 font-mono text-[0.625rem] uppercase tracking-[0.08em] transition-colors",
                active ? "text-foreground" : "text-muted-foreground",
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
          className="flex min-h-11 flex-col items-center justify-center gap-0.5 font-mono text-[0.625rem] uppercase tracking-[0.08em] text-muted-foreground transition-colors hover:text-foreground"
        >
          <SearchIcon aria-hidden="true" className="size-4" strokeWidth={1.4} />
          Search
        </button>
      </div>
    </nav>
  );
}
