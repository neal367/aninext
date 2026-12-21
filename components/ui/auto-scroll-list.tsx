"use client";

import { PauseIcon, PlayIcon } from "lucide-react";
import { useCallback, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import { useHydrated } from "./use-hydrated";

const EDGE_THRESHOLD = 4;
const AUTO_SCROLL_SPEED = 24; // px per second
const LOOP_RESUME_DELAY = 700;

/**
 * Vertically looping list marquee for the Trending ledger.
 *
 * Duplicates the caller's `<li>` children into a seamless second pass and
 * drifts slowly upward when visible. The drift is a compositor transform
 * animation over the duplicated track, which avoids the integer scrollTop
 * stepping that made the ledger shimmer as it moved. Hovering, keyboard focus,
 * interaction, hidden tabs, offscreen position, and `prefers-reduced-motion`
 * pause it; a compact play/pause control keeps the motion user-controllable.
 * Clone rows stay clickable but leave the tab order and accessibility tree.
 */
export function AutoScrollList({
  children,
  label,
  className,
}: {
  children: ReactNode;
  /** Accessible name for the list region and its auto-scroll control. */
  label: string;
  className?: string | undefined;
}) {
  "use memo";
  const hydrated = useHydrated();
  const trackRef = useRef<HTMLDivElement>(null);
  const [overflowing, setOverflowing] = useState(false);
  const [paused, setPaused] = useState(false);

  const userPausedRef = useRef(false);
  const pointerHoverRef = useRef(false);
  const focusInsideRef = useRef(false);
  const draggingRef = useRef(false);
  const visibleRef = useRef(true);
  const loopHeightRef = useRef(0);
  const loopAnimationRef = useRef<Animation | null>(null);
  const updateLoopRef = useRef<(() => void) | null>(null);
  const resyncLoopRef = useRef<(() => void) | null>(null);
  const cooldownUntilRef = useRef(0);
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pauseTemporarily = useCallback((ms: number) => {
    cooldownUntilRef.current = performance.now() + ms;
    updateLoopRef.current?.();
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = setTimeout(() => {
      resumeTimerRef.current = null;
      updateLoopRef.current?.();
    }, ms + 40);
  }, []);

  // Clone markup is mounted only after hydration, so its ref callback runs
  // separately from the viewport setup and re-measures the transform track.
  const attachClone = useCallback((node: HTMLOListElement | null) => {
    if (!node) return;
    // Clone rows stay mouse/touch clickable but leave the tab order and
    // accessibility tree; the original group remains fully reachable.
    for (const element of node.querySelectorAll<HTMLElement>(
      "a[href], button, input, select, textarea, [tabindex]",
    )) {
      element.tabIndex = -1;
    }
    node
      .closest<HTMLElement>("[data-list-viewport]")
      ?.setAttribute("data-scroll-rail-loop", "ready");
    resyncLoopRef.current?.();
  }, []);

  const attachTrack = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      trackRef.current = node;

      const track = node.querySelector<HTMLElement>("[data-list-track]");
      const primary = node.querySelector<HTMLElement>('[data-list-group="primary"]');

      const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

      let syncFrame = 0;
      let animation: Animation | null = null;
      let animationLoopHeight = 0;

      const clearTransformMode = () => {
        node.removeAttribute("data-scroll-rail-mode");
        if (track) track.style.transform = "";
      };

      const cancelAnimation = () => {
        if (animation) {
          animation.cancel();
          animation = null;
          animationLoopHeight = 0;
        }
        loopAnimationRef.current = null;
        clearTransformMode();
      };

      const canAutoMove = () => {
        const loopHeight = loopHeightRef.current;
        return (
          loopHeight > node.clientHeight + EDGE_THRESHOLD &&
          !userPausedRef.current &&
          !pointerHoverRef.current &&
          !focusInsideRef.current &&
          !draggingRef.current &&
          visibleRef.current &&
          document.visibilityState === "visible" &&
          performance.now() >= cooldownUntilRef.current &&
          !motionQuery.matches
        );
      };

      const ensureAnimation = (): Animation | null => {
        if (!track || typeof track.animate !== "function" || motionQuery.matches) return null;
        const loopHeight = loopHeightRef.current;
        if (loopHeight <= 0) return null;
        if (animation && Math.abs(animationLoopHeight - loopHeight) < 0.5) return animation;

        let progress = 0;
        if (animation) {
          const previousDuration = (animationLoopHeight / AUTO_SCROLL_SPEED) * 1000;
          if (previousDuration > 0) {
            const time = Number(animation.currentTime ?? 0);
            progress =
              (((time % previousDuration) + previousDuration) % previousDuration) /
              previousDuration;
          }
          animation.cancel();
          animation = null;
        }

        const duration = (loopHeight / AUTO_SCROLL_SPEED) * 1000;
        animation = track.animate(
          [
            { transform: "translate3d(0px, 0px, 0px)" },
            { transform: `translate3d(0px, ${-loopHeight}px, 0px)` },
          ],
          { duration, iterations: Infinity, easing: "linear" },
        );
        animationLoopHeight = loopHeight;
        animation.currentTime = progress * duration;
        loopAnimationRef.current = animation;
        node.setAttribute("data-scroll-rail-mode", "transform");
        return animation;
      };

      const stopLoop = () => {
        animation?.pause();
      };

      const startLoop = () => {
        const active = ensureAnimation();
        if (!active) {
          stopLoop();
          return;
        }
        if (active.playState !== "running") active.play();
      };

      const updateLoop = () => {
        if (canAutoMove()) startLoop();
        else stopLoop();
      };
      updateLoopRef.current = updateLoop;

      const sync = () => {
        const loopHeight = primary?.getBoundingClientRect().height ?? 0;
        loopHeightRef.current = loopHeight;
        const over = loopHeight > node.clientHeight + EDGE_THRESHOLD;
        setOverflowing((current) => (current === over ? current : over));

        if (!over || motionQuery.matches) {
          if (animation) cancelAnimation();
          updateLoop();
          return;
        }
        if (animation) ensureAnimation();
        updateLoop();
      };

      const schedule = () => {
        if (syncFrame) return;
        syncFrame = requestAnimationFrame(() => {
          syncFrame = 0;
          sync();
        });
      };
      resyncLoopRef.current = schedule;

      const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
      observer?.observe(node);
      if (primary) observer?.observe(primary);

      const intersection =
        typeof IntersectionObserver === "undefined"
          ? null
          : new IntersectionObserver(
              (entries) => {
                visibleRef.current = entries.some((entry) => entry.isIntersecting);
                updateLoop();
              },
              { rootMargin: "120px" },
            );
      if (intersection) {
        // Let the observer make the first visibility call so an offscreen list
        // never allocates a transform track/animation.
        visibleRef.current = false;
        intersection.observe(node);
      } else {
        visibleRef.current = true;
      }

      const onVisibilityChange = () => updateLoop();
      const onMotionChange = () => {
        if (motionQuery.matches) cancelAnimation();
        updateLoop();
      };
      const onWindowPointerEnd = () => {
        if (!draggingRef.current) return;
        draggingRef.current = false;
        pauseTemporarily(LOOP_RESUME_DELAY);
      };

      document.addEventListener("visibilitychange", onVisibilityChange);
      motionQuery.addEventListener("change", onMotionChange);
      window.addEventListener("pointerup", onWindowPointerEnd);
      window.addEventListener("pointercancel", onWindowPointerEnd);
      schedule();

      return () => {
        observer?.disconnect();
        intersection?.disconnect();
        document.removeEventListener("visibilitychange", onVisibilityChange);
        motionQuery.removeEventListener("change", onMotionChange);
        window.removeEventListener("pointerup", onWindowPointerEnd);
        window.removeEventListener("pointercancel", onWindowPointerEnd);
        if (syncFrame) cancelAnimationFrame(syncFrame);
        if (resumeTimerRef.current) {
          clearTimeout(resumeTimerRef.current);
          resumeTimerRef.current = null;
        }
        cancelAnimation();
        updateLoopRef.current = null;
        if (resyncLoopRef.current === schedule) resyncLoopRef.current = null;
        loopHeightRef.current = 0;
        if (trackRef.current === node) trackRef.current = null;
        node.removeAttribute("data-scroll-rail-loop");
      };
    },
    [pauseTemporarily],
  );

  function togglePause() {
    userPausedRef.current = !userPausedRef.current;
    setPaused(userPausedRef.current);
    updateLoopRef.current?.();
  }

  const pauseHandlers = {
    onPointerEnter: (event: React.PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointerHoverRef.current = true;
      updateLoopRef.current?.();
    },
    onPointerLeave: (event: React.PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointerHoverRef.current = false;
      updateLoopRef.current?.();
    },
    onPointerDown: () => {
      draggingRef.current = true;
      updateLoopRef.current?.();
    },
    onPointerUp: () => {
      const wasDragging = draggingRef.current;
      draggingRef.current = false;
      if (wasDragging) pauseTemporarily(LOOP_RESUME_DELAY);
      else updateLoopRef.current?.();
    },
    onPointerCancel: () => {
      const wasDragging = draggingRef.current;
      draggingRef.current = false;
      if (wasDragging) pauseTemporarily(LOOP_RESUME_DELAY);
      else updateLoopRef.current?.();
    },
    onFocus: (event: React.FocusEvent<HTMLDivElement>) => {
      const target = event.target;
      focusInsideRef.current = target instanceof HTMLElement && target.matches(":focus-visible");
      updateLoopRef.current?.();
    },
    onBlur: (event: React.FocusEvent<HTMLDivElement>) => {
      if (event.currentTarget.contains(event.relatedTarget)) return;
      focusInsideRef.current = false;
      updateLoopRef.current?.();
    },
  };

  return (
    <div data-slot="auto-scroll-list" className={cn("relative min-h-0", className)}>
      <div
        ref={attachTrack}
        data-list-viewport=""
        className="no-scrollbar h-full overflow-hidden overscroll-y-contain motion-reduce:overflow-y-auto"
        {...pauseHandlers}
      >
        <div data-list-track className="flex flex-col">
          <ol
            data-list-group="primary"
            className="flex shrink-0 flex-col gap-0.5 pb-0.5"
            aria-label={`${label} list`}
          >
            {children}
          </ol>
          {hydrated && (
            <ol
              ref={attachClone}
              data-list-group="clone"
              aria-hidden="true"
              className="scroll-rail-clone flex shrink-0 flex-col gap-0.5 pb-0.5"
            >
              {children}
            </ol>
          )}
        </div>
      </div>
      {overflowing && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-background via-background/65 to-transparent motion-reduce:hidden"
        />
      )}
      {overflowing && (
        <button
          type="button"
          data-auto-loop-toggle
          onClick={togglePause}
          aria-label={paused ? `Resume auto-scroll for ${label}` : `Pause auto-scroll for ${label}`}
          aria-pressed={paused}
          className="absolute right-1 bottom-1 z-10 flex size-7 items-center justify-center rounded-full border border-border-soft bg-background/85 text-muted-foreground backdrop-blur-md transition-colors hover:border-border hover:text-foreground focus-ring motion-reduce:hidden"
        >
          {paused ? (
            <PlayIcon aria-hidden="true" className="ml-0.5 size-3 fill-current" />
          ) : (
            <PauseIcon aria-hidden="true" className="size-3 fill-current" />
          )}
        </button>
      )}
    </div>
  );
}
