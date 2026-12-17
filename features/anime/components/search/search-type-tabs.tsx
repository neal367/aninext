import Link from "next/link";

import { ScrollActiveNav } from "@/components/ui/scroll-active-nav";
import {
  isMediaSearch,
  SEARCH_TYPE_TABS,
  searchHref,
  type SearchParamsState,
} from "@/features/anime/lib/advanced-search";
import { formatsForMediaType } from "@/features/anime/lib/filter-constants";
import { cn } from "@/lib/utils";

/** Lateral search-type tabs. Active state lives in the URL, so it is linkable. */
export function SearchTypeTabs({ params }: { params: SearchParamsState }) {
  return (
    <ScrollActiveNav
      aria-label="Search result types"
      className="no-scrollbar mt-5 flex gap-5 overflow-x-auto max-sm:[mask-image:linear-gradient(to_right,black_88%,transparent)]"
    >
      {SEARCH_TYPE_TABS.map((tab) => {
        const active = params.type === tab.value;
        const next: SearchParamsState = { ...params, type: tab.value, page: 1 };
        if (!isMediaSearch(tab.value)) {
          next.year = undefined;
          next.score = undefined;
          next.genre = undefined;
          next.format = undefined;
          next.status = undefined;
          next.sort = undefined;
        } else if (
          next.format &&
          !formatsForMediaType(tab.value === "manga" ? "MANGA" : "ANIME").includes(next.format)
        ) {
          next.format = undefined;
        }
        return (
          <Link
            key={tab.value}
            href={searchHref(next)}
            scroll={false}
            {...(active ? { "aria-current": "page" as const } : {})}
            className={cn(
              "relative flex min-h-11 shrink-0 items-center rounded-t-[2px] pb-2.5 pt-1 font-mono text-[0.75rem] uppercase tracking-[0.14em] transition-colors focus-ring",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
            {active && (
              <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-signal" />
            )}
          </Link>
        );
      })}
    </ScrollActiveNav>
  );
}
