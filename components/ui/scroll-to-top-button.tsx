"use client";

import { ArrowUpIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { Suspense, use } from "react";
import { browser } from "react-dom";

import { Button } from "@/components/ui/button";
import { isBrowseCollectionPath } from "@/lib/collection-routes";
import { subscribeWindowScroll } from "@/lib/scroll-events";
import { cn } from "@/lib/utils";

const SHOW_AFTER_PX = 600;

/** Floating button that appears after scrolling down, jumping back to top. */
export function ScrollToTopButton() {
  return (
    <Suspense fallback={null}>
      <ScrollToTopButtonContent />
    </Suspense>
  );
}

function ScrollToTopButtonContent() {
  "use memo";
  use(browser("Button visibility depends on the browser's current route."));
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const visibleRef = useRef(false);

  // Visibility subscription via ref callback (React 19 cleanup) — no effect.
  // The button is permanently mounted, so this attaches exactly once. Update
  // synchronously in the ref callback: waiting for an animation frame painted
  // a stale visible button for one frame after remounting on a new route.
  const trackRef = useCallback((_node: HTMLButtonElement | null) => {
    if (!_node) return;
    const button = _node;
    const update = () => {
      const nextVisible = window.scrollY > SHOW_AFTER_PX;
      if (nextVisible === visibleRef.current) return;
      visibleRef.current = nextVisible;
      // Hiding must never leave keyboard focus on an aria-hidden control.
      if (!nextVisible && document.activeElement === button) button.blur();
      setVisible(nextVisible);
    };
    const unsubscribe = subscribeWindowScroll(update);
    update();
    return unsubscribe;
  }, []);

  // Browse collections have their own page-rail navigation — the floating
  // button stays out of the way there and shows everywhere else.
  if (isBrowseCollectionPath(pathname)) return null;

  return (
    <Button
      type="button"
      size="icon"
      ref={trackRef}
      aria-label="Scroll to top"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      onClick={() => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      }}
      className={cn(
        "fixed right-4 bottom-20 z-40 size-11 cursor-pointer rounded-[2px] border border-border-soft bg-background/80 text-muted-foreground shadow-sm backdrop-blur-xl transition-all duration-200 hover:text-foreground md:right-6 md:bottom-6 md:size-10",
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0",
      )}
    >
      <ArrowUpIcon className="size-3.5" />
    </Button>
  );
}
