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
      className="no-scrollbar flex gap-5 overflow-x-auto max-sm:[mask-image:linear-gradient(to_right,black_88%,transparent)]"
    >
      {TABS.map((tab) => {
        const isActive = tab.key === active;
        return (
          <Link
            key={tab.key}
            href={tab.href}
            {...(isActive ? { "aria-current": "page" as const } : {})}
            className={cn(
              "relative flex min-h-11 shrink-0 items-center rounded-t-[2px] pb-2.5 pt-1 font-mono text-[0.75rem] uppercase tracking-[0.14em] transition-colors focus-ring",
              isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
            {isActive && (
              <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-signal" />
            )}
          </Link>
        );
      })}
    </ScrollActiveNav>
  );
}
