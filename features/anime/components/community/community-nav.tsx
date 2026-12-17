import Link from "next/link";

import { ScrollActiveNav } from "@/components/ui/scroll-active-nav";
import { activityHref, reviewsHref, threadsHref } from "@/lib/routes";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "activity", label: "Activity", href: activityHref() },
  { key: "reviews", label: "Reviews", href: reviewsHref(1) },
  { key: "threads", label: "Threads", href: threadsHref() },
] as const;

/** Shared section tabs for the three community index routes. */
export function CommunityNav({ active }: { active: "activity" | "reviews" | "threads" }) {
  return (
    <ScrollActiveNav
      aria-label="Community sections"
      className="no-scrollbar flex gap-1 overflow-x-auto border-b border-border-soft/70 max-sm:[mask-image:linear-gradient(to_right,black_88%,transparent)]"
    >
      {TABS.map((tab) => {
        const isActive = tab.key === active;
        return (
          <Link
            key={tab.key}
            href={tab.href}
            {...(isActive ? { "aria-current": "page" as const } : {})}
            className={cn(
              "relative -mb-px flex min-h-11 shrink-0 items-center rounded-t-[2px] px-3 pb-3 pt-2 font-mono text-[0.75rem] uppercase tracking-[0.14em] transition-colors focus-ring",
              isActive
                ? "text-foreground"
                : "text-muted-foreground hover:bg-surface-1/40 hover:text-foreground",
            )}
          >
            {tab.label}
            {isActive && (
              <span aria-hidden="true" className="absolute inset-x-2 bottom-0 h-[2px] bg-signal" />
            )}
          </Link>
        );
      })}
    </ScrollActiveNav>
  );
}

/**
 * Shared editorial header for community indexes (activity, threads, reviews).
 * The panel ties the page title, description and section tabs into one calm
 * surface instead of stacking loose text above the list.
 */
export function CommunityHeader({
  active,
  title,
  description,
}: {
  active: "activity" | "reviews" | "threads";
  title: string;
  description: string;
}) {
  return (
    <header className="relative overflow-hidden rounded-[3px] border border-border-soft/70 bg-surface-1/25 px-5 pt-7 sm:px-8 sm:pt-9">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,var(--signal-soft),transparent_58%)]"
      />
      <div className="relative">
        <h1 className="display text-[clamp(2.4rem,6vw,4rem)]">{title}</h1>
        <p className="mt-3 max-w-xl text-[0.95rem] leading-7 text-pretty text-muted-foreground">
          {description}
        </p>
        <div className="mt-6">
          <CommunityNav active={active} />
        </div>
      </div>
    </header>
  );
}
