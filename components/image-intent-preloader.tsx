"use client";

import { useEffect } from "react";
import { preload } from "react-dom";

const HOVER_PRELOAD_DELAY_MS = 150;
const LINK_SELECTOR = "a[data-preload-images], a[data-preload-images-on-press]";
const HOVER_ATTRIBUTE = "data-preload-images";
const PRESS_ATTRIBUTE = "data-preload-images-on-press";

/**
 * Warm destination artwork when a link is about to be followed.
 *
 * Hovering waits briefly and warms only the shared morph cover. Pressing or
 * focusing warms the remaining press-only image (the destination banner) as
 * well, because those are stronger signals and tabbing through a grid should
 * not download every banner. The delegation lives here once instead of adding
 * a client boundary to every card.
 */
export function ImageIntentPreloader() {
  useEffect(() => {
    const warmed = new Set<string>();

    const warm = (link: Element, attributes: readonly string[], priority?: "high") => {
      for (const attribute of attributes) {
        const sources = link.getAttribute(attribute);
        if (!sources) continue;
        for (const source of sources.split(/\s+/)) {
          if (!source || warmed.has(source)) continue;
          warmed.add(source);
          preload(source, priority ? { as: "image", fetchPriority: priority } : { as: "image" });
        }
      }
    };

    const closestLink = (target: EventTarget | null): Element | null => {
      if (!(target instanceof Element)) return null;
      return target.closest(LINK_SELECTOR);
    };

    let hoverTimer: number | null = null;
    let hoverLink: Element | null = null;
    const cancelHover = () => {
      if (hoverTimer !== null) {
        window.clearTimeout(hoverTimer);
        hoverTimer = null;
      }
      hoverLink = null;
    };
    const scheduleHover = (link: Element | null) => {
      if (!link) {
        cancelHover();
        return;
      }
      if (link === hoverLink) return;
      cancelHover();
      hoverLink = link;
      hoverTimer = window.setTimeout(() => {
        hoverTimer = null;
        if (link.isConnected) warm(link, [HOVER_ATTRIBUTE]);
      }, HOVER_PRELOAD_DELAY_MS);
    };

    const onPointerOver = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      scheduleHover(closestLink(event.target));
    };
    const onPointerOut = (event: PointerEvent) => {
      if (!hoverLink) return;
      if (closestLink(event.relatedTarget) === hoverLink) return;
      cancelHover();
    };
    const onPointerDown = (event: PointerEvent) => {
      const link = closestLink(event.target);
      if (!link) return;
      cancelHover();
      warm(link, [HOVER_ATTRIBUTE, PRESS_ATTRIBUTE], "high");
    };
    const onFocusIn = (event: FocusEvent) => {
      const link = closestLink(event.target);
      if (!link) return;
      cancelHover();
      warm(link, [HOVER_ATTRIBUTE, PRESS_ATTRIBUTE]);
    };

    document.addEventListener("pointerover", onPointerOver, { passive: true });
    document.addEventListener("pointerout", onPointerOut, { passive: true });
    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("focusin", onFocusIn);
    return () => {
      cancelHover();
      document.removeEventListener("pointerover", onPointerOver);
      document.removeEventListener("pointerout", onPointerOut);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("focusin", onFocusIn);
    };
  }, []);

  return null;
}
