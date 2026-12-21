"use client";

import { ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon } from "lucide-react";
import { useCallback, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import { useHydrated } from "./use-hydrated";

const EDGE_THRESHOLD = 4;
const AUTO_SCROLL_SPEED = 28; // px per second
const LOOP_RESUME_DELAY = 700;

/**
 * Horizontally scrollable, snap-aligned content strip.
 *
 * Native overflow scrolling keeps touch/trackpad behavior free; the overlaid
 * arrow controls and the slim progress thumb are the only client-side work,
 * and both stay out of the DOM until the rail actually overflows. Progress is
 * written straight to a ref inside a rAF so scrolling never re-renders the
 * card children.
 *
 * With `autoLoop`, the strip is duplicated into a seamless marquee copy and
 * drifts slowly when visible. The drift is a compositor-driven transform
 * animation over the duplicated track, so it stays subpixel-smooth without
 * fighting native scroll rounding or firing scroll layout reads every frame.
 * Hovering, focusing, horizontal wheel input, hiding the tab, leaving the
 * viewport, or `prefers-reduced-motion` pauses it, and a compact play/pause
 * control keeps the motion user-controllable (WCAG 2.2.2). Clone links stay
 * clickable but are removed from the tab order and accessibility tree.
 */
export function ScrollRail({
  children,
  label,
  bleed = false,
  autoLoop = false,
  className,
}: {
  children: ReactNode;
  /** Accessible name for the scroll region and its controls. */
  label: string;
  /** Full-bleed pagination gutter so cards can peek off the viewport edge. */
  bleed?: boolean | undefined;
  /** Duplicate the strip and drift it slowly in a seamless horizontal loop. */
  autoLoop?: boolean | undefined;
  className?: string | undefined;
}) {
  "use memo";
  const hydrated = useHydrated();
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [autoPaused, setAutoPaused] = useState(false);
  const [motionReduced, setMotionReduced] = useState(false);
  const overflowing = canPrev || canNext;

  const userPausedRef = useRef(false);
  const pointerHoverRef = useRef(false);
  const focusInsideRef = useRef(false);
  const draggingRef = useRef(false);
  const visibleRef = useRef(true);
  const loopWidthRef = useRef(0);
  const loopAnimationRef = useRef<Animation | null>(null);
  const updateLoopRef = useRef<(() => void) | null>(null);
  const resyncLoopRef = useRef<(() => void) | null>(null);
  const cooldownUntilRef = useRef(0);
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const suppressClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pauseAutoTemporarily = useCallback((ms: number) => {
    cooldownUntilRef.current = performance.now() + ms;
    updateLoopRef.current?.();
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = setTimeout(() => {
      resumeTimerRef.current = null;
      updateLoopRef.current?.();
    }, ms + 40);
  }, []);

  /** Shift the running loop by a pixel delta while preserving its phase. */
  const nudgeLoop = useCallback((deltaPx: number) => {
    const animation = loopAnimationRef.current;
    const loopWidth = loopWidthRef.current;
    if (!animation || loopWidth <= 0) return false;
    const duration = (loopWidth / AUTO_SCROLL_SPEED) * 1000;
    if (duration <= 0) return false;
    const current = Number(animation.currentTime ?? 0);
    const deltaMs = (deltaPx / AUTO_SCROLL_SPEED) * 1000;
    animation.currentTime = (((current + deltaMs) % duration) + duration) % duration;
    return true;
  }, []);

  // Clone markup is mounted only after hydration, so its ref callback runs
  // separately from the viewport setup and re-measures the transform track.
  const attachClone = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    // Clone links stay mouse/touch clickable but leave the tab order and
    // accessibility tree; the original group remains fully reachable.
    for (const element of node.querySelectorAll<HTMLElement>(
      "a[href], button, input, select, textarea, [tabindex]",
    )) {
      element.tabIndex = -1;
    }
    node
      .closest<HTMLElement>("[data-rail-viewport]")
      ?.setAttribute("data-scroll-rail-loop", "ready");
    resyncLoopRef.current?.();
  }, []);

  const attachTrack = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      trackRef.current = node;

      const track = autoLoop ? node.querySelector<HTMLElement>("[data-rail-track]") : null;
      const primary = autoLoop
        ? node.querySelector<HTMLElement>('[data-rail-group="primary"]')
        : null;

      const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      setMotionReduced(motionQuery.matches);

      let animation: Animation | null = null;
      let animationLoopWidth = 0;

      const clearTransformMode = () => {
        node.removeAttribute("data-scroll-rail-mode");
        if (track) track.style.transform = "";
      };

      const cancelAnimation = () => {
        if (animation) {
          animation.cancel();
          animation = null;
          animationLoopWidth = 0;
        }
        loopAnimationRef.current = null;
        clearTransformMode();
      };

      const canAutoMove = () => {
        const loopWidth = loopWidthRef.current;
        return (
          autoLoop &&
          track !== null &&
          loopWidth > node.clientWidth + EDGE_THRESHOLD &&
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
        const loopWidth = loopWidthRef.current;
        if (loopWidth <= 0) return null;
        if (animation && Math.abs(animationLoopWidth - loopWidth) < 0.5) return animation;

        let progress = 0;
        if (animation) {
          const previousDuration = (animationLoopWidth / AUTO_SCROLL_SPEED) * 1000;
          if (previousDuration > 0) {
            const time = Number(animation.currentTime ?? 0);
            progress =
              (((time % previousDuration) + previousDuration) % previousDuration) /
              previousDuration;
          }
          animation.cancel();
          animation = null;
        }

        const duration = (loopWidth / AUTO_SCROLL_SPEED) * 1000;
        animation = track.animate(
          [
            { transform: "translate3d(0px, 0px, 0px)" },
            { transform: `translate3d(${-loopWidth}px, 0px, 0px)` },
          ],
          { duration, iterations: Infinity, easing: "linear" },
        );
        animationLoopWidth = loopWidth;
        animation.currentTime = progress * duration;
        loopAnimationRef.current = animation;
        // The duplicated group only becomes visible once the transform track
        // is measured and running; until then it stays display:none.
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

      const syncStatic = () => {
        const max = node.scrollWidth - node.clientWidth;
        const position = node.scrollLeft;
        const prev = position > EDGE_THRESHOLD;
        const next = max > EDGE_THRESHOLD && position < max - EDGE_THRESHOLD;
        setCanPrev((current) => (current === prev ? current : prev));
        setCanNext((current) => (current === next ? current : next));

        const thumb = thumbRef.current;
        if (!thumb) return;
        if (max <= 0) {
          thumb.style.width = "100%";
          thumb.style.left = "0%";
          return;
        }
        const width = Math.min(100, Math.max(12, (node.clientWidth / node.scrollWidth) * 100));
        const ratio = Math.min(1, Math.max(0, position / max));
        thumb.style.width = `${width}%`;
        thumb.style.left = `${ratio * (100 - width)}%`;
      };

      const syncLoop = () => {
        const loopWidth = primary?.getBoundingClientRect().width ?? 0;
        loopWidthRef.current = loopWidth;
        const over = loopWidth > node.clientWidth + EDGE_THRESHOLD;
        setCanPrev((current) => (current === over ? current : over));
        setCanNext((current) => (current === over ? current : over));

        if (!over || motionQuery.matches) {
          if (animation) cancelAnimation();
          updateLoop();
          return;
        }
        if (animation) ensureAnimation();
        updateLoop();
      };

      let syncFrame = 0;
      const update = () => {
        syncFrame = 0;
        if (autoLoop) syncLoop();
        else syncStatic();
      };
      const schedule = () => {
        if (syncFrame) return;
        syncFrame = requestAnimationFrame(update);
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
        // Let the observer make the first visibility call so offscreen rails
        // never allocate a transform track/animation.
        visibleRef.current = false;
        intersection.observe(node);
      } else {
        visibleRef.current = true;
      }

      const onVisibilityChange = () => updateLoop();
      const onMotionChange = () => {
        setMotionReduced(motionQuery.matches);
        if (motionQuery.matches) cancelAnimation();
        updateLoop();
      };
      const onWindowPointerEnd = (event: PointerEvent) => {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== event.pointerId) return;
        dragRef.current = null;
        const wasDragging = draggingRef.current;
        draggingRef.current = false;
        if (wasDragging) pauseAutoTemporarily(LOOP_RESUME_DELAY);
        else updateLoopRef.current?.();
      };
      const onWheel = (event: WheelEvent) => {
        if (
          !autoLoop ||
          !loopAnimationRef.current ||
          motionQuery.matches ||
          event.deltaX === 0 ||
          Math.abs(event.deltaX) <= Math.abs(event.deltaY)
        ) {
          return;
        }
        event.preventDefault();
        nudgeLoop(event.deltaX);
      };

      document.addEventListener("visibilitychange", onVisibilityChange);
      motionQuery.addEventListener("change", onMotionChange);
      window.addEventListener("pointerup", onWindowPointerEnd);
      window.addEventListener("pointercancel", onWindowPointerEnd);
      if (!autoLoop) node.addEventListener("scroll", schedule, { passive: true });
      node.addEventListener("wheel", onWheel, { passive: false });
      schedule();

      return () => {
        observer?.disconnect();
        intersection?.disconnect();
        document.removeEventListener("visibilitychange", onVisibilityChange);
        motionQuery.removeEventListener("change", onMotionChange);
        window.removeEventListener("pointerup", onWindowPointerEnd);
        window.removeEventListener("pointercancel", onWindowPointerEnd);
        if (!autoLoop) node.removeEventListener("scroll", schedule);
        node.removeEventListener("wheel", onWheel);
        if (syncFrame) cancelAnimationFrame(syncFrame);
        if (resumeTimerRef.current) {
          clearTimeout(resumeTimerRef.current);
          resumeTimerRef.current = null;
        }
        if (suppressClickTimerRef.current) {
          clearTimeout(suppressClickTimerRef.current);
          suppressClickTimerRef.current = null;
        }
        cancelAnimation();
        updateLoopRef.current = null;
        if (resyncLoopRef.current === schedule) resyncLoopRef.current = null;
        if (trackRef.current === node) trackRef.current = null;
        if (autoLoop) {
          loopWidthRef.current = 0;
          node.removeAttribute("data-scroll-rail-loop");
        }
      };
    },
    [autoLoop, nudgeLoop, pauseAutoTemporarily],
  );

  function scrollPage(direction: -1 | 1) {
    const track = trackRef.current;
    if (!track) return;
    const distance = Math.max(240, Math.round(track.clientWidth * 0.82));
    if (autoLoop && nudgeLoop(direction * distance)) {
      pauseAutoTemporarily(LOOP_RESUME_DELAY);
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollBy({ left: direction * distance, behavior: reduce ? "auto" : "smooth" });
    if (autoLoop) pauseAutoTemporarily(LOOP_RESUME_DELAY);
  }

  function toggleAutoLoop() {
    userPausedRef.current = !userPausedRef.current;
    setAutoPaused(userPausedRef.current);
    updateLoopRef.current?.();
  }

  const loopHandlers = autoLoop
    ? {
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
        onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => {
          if (!loopAnimationRef.current || dragRef.current) return;
          if (event.pointerType === "mouse" && event.button !== 0) return;
          draggingRef.current = true;
          dragRef.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            lastX: event.clientX,
            moved: false,
          };
          updateLoopRef.current?.();
        },
        onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => {
          const drag = dragRef.current;
          if (!drag || drag.pointerId !== event.pointerId) return;
          const dx = event.clientX - drag.startX;
          const dy = event.clientY - drag.startY;
          if (!drag.moved) {
            if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
            if (Math.abs(dy) > Math.abs(dx)) {
              dragRef.current = null;
              draggingRef.current = false;
              updateLoopRef.current?.();
              return;
            }
            drag.moved = true;
            try {
              event.currentTarget.setPointerCapture?.(event.pointerId);
            } catch {
              // Synthetic events and older browsers may not support capture.
            }
          }
          const delta = drag.lastX - event.clientX;
          drag.lastX = event.clientX;
          if (delta !== 0) nudgeLoop(delta);
        },
        onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => {
          const drag = dragRef.current;
          dragRef.current = null;
          if (drag?.moved && drag.pointerId === event.pointerId) {
            suppressClickRef.current = true;
            if (suppressClickTimerRef.current) clearTimeout(suppressClickTimerRef.current);
            suppressClickTimerRef.current = setTimeout(() => {
              suppressClickRef.current = false;
              suppressClickTimerRef.current = null;
            }, 0);
          }
          try {
            if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
              event.currentTarget.releasePointerCapture(event.pointerId);
            }
          } catch {
            // Ignore release failures after a cancelled pointer.
          }
          const wasDragging = draggingRef.current;
          draggingRef.current = false;
          if (wasDragging) pauseAutoTemporarily(LOOP_RESUME_DELAY);
          else updateLoopRef.current?.();
        },
        onPointerCancel: (event: React.PointerEvent<HTMLDivElement>) => {
          dragRef.current = null;
          try {
            if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
              event.currentTarget.releasePointerCapture(event.pointerId);
            }
          } catch {
            // Ignore release failures after a cancelled pointer.
          }
          const wasDragging = draggingRef.current;
          draggingRef.current = false;
          if (wasDragging) pauseAutoTemporarily(LOOP_RESUME_DELAY);
          else updateLoopRef.current?.();
        },
        onClickCapture: (event: React.MouseEvent<HTMLDivElement>) => {
          if (!suppressClickRef.current) return;
          suppressClickRef.current = false;
          if (suppressClickTimerRef.current) {
            clearTimeout(suppressClickTimerRef.current);
            suppressClickTimerRef.current = null;
          }
          event.preventDefault();
          event.stopPropagation();
        },
        // Links and cover images are natively draggable; letting the browser
        // start a drag would cancel our pointer capture mid-swipe.
        onDragStart: (event: React.DragEvent<HTMLDivElement>) => {
          event.preventDefault();
        },
        onFocus: (event: React.FocusEvent<HTMLDivElement>) => {
          // Pause for keyboard focus, but not for mouse/touch clicks. The
          // pause/resume control sits outside this viewport so it never pauses
          // itself by hovering or focusing.
          const target = event.target;
          focusInsideRef.current =
            target instanceof HTMLElement && target.matches(":focus-visible");
          updateLoopRef.current?.();
        },
        onBlur: (event: React.FocusEvent<HTMLDivElement>) => {
          if (event.currentTarget.contains(event.relatedTarget)) return;
          focusInsideRef.current = false;
          updateLoopRef.current?.();
        },
      }
    : {};

  // With reduced motion the transform track is disabled, so the rail falls
  // back to native overflow scrolling and needs the same pointer affordances
  // as a manual rail (a horizontal wheel alone cannot drive it).
  const showScrollButtons = !autoLoop || motionReduced;
  const railContent = autoLoop ? (
    <div data-rail-track className="flex w-max">
      <div data-rail-group="primary" className="flex shrink-0 gap-4 pr-4 sm:gap-5 sm:pr-5">
        {children}
      </div>
      {hydrated && (
        <div
          ref={attachClone}
          data-rail-group="clone"
          aria-hidden="true"
          className="scroll-rail-clone flex shrink-0 gap-4 pr-4 sm:gap-5 sm:pr-5"
        >
          {children}
        </div>
      )}
    </div>
  ) : (
    children
  );

  return (
    <div data-slot="scroll-rail" className={cn("group/rail relative", className)}>
      <div className="relative">
        <div
          ref={attachTrack}
          data-rail-viewport=""
          role="region"
          aria-label={label}
          tabIndex={0}
          {...loopHandlers}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") {
              event.preventDefault();
              scrollPage(-1);
            } else if (event.key === "ArrowRight") {
              event.preventDefault();
              scrollPage(1);
            }
          }}
          className={cn(
            // `relative` keeps the scroll container's clipped flex overflow from
            // leaking into the document's horizontal scroll width on narrow
            // viewports (notably the detail recommendations rail).
            "no-scrollbar relative flex items-stretch gap-4 overflow-x-auto overscroll-x-contain pb-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-signal sm:gap-5",
            autoLoop
              ? "snap-none motion-reduce:snap-x motion-reduce:snap-mandatory"
              : "snap-x snap-mandatory",
            bleed &&
              "-mx-4 scroll-px-4 px-4 sm:-mx-7 sm:scroll-px-7 sm:px-7 lg:-mx-10 lg:scroll-px-10 lg:px-10",
          )}
        >
          {railContent}
        </div>

        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 w-12 bg-gradient-to-r from-background to-transparent transition-opacity duration-200",
            bleed ? "-left-4 sm:-left-7 lg:-left-10" : "left-0",
            canPrev ? "opacity-100" : "opacity-0",
          )}
        />
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 w-12 bg-gradient-to-l from-background to-transparent transition-opacity duration-200",
            bleed ? "-right-4 sm:-right-7 lg:-right-10" : "right-0",
            canNext ? "opacity-100" : "opacity-0",
          )}
        />

        {showScrollButtons && canPrev && (
          <button
            type="button"
            aria-label={`Scroll ${label} left`}
            onClick={() => scrollPage(-1)}
            className="absolute left-2 top-1/2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background/85 text-foreground shadow-[0_8px_24px_-8px_rgba(0,0,0,0.9)] backdrop-blur-md transition-colors hover:border-signal/60 hover:text-signal focus-ring sm:flex"
          >
            <ChevronLeftIcon aria-hidden="true" className="size-4" />
          </button>
        )}
        {showScrollButtons && canNext && (
          <button
            type="button"
            aria-label={`Scroll ${label} right`}
            onClick={() => scrollPage(1)}
            className="absolute right-2 top-1/2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background/85 text-foreground shadow-[0_8px_24px_-8px_rgba(0,0,0,0.9)] backdrop-blur-md transition-colors hover:border-signal/60 hover:text-signal focus-ring sm:flex"
          >
            <ChevronRightIcon aria-hidden="true" className="size-4" />
          </button>
        )}
      </div>

      {autoLoop ? (
        <div className="mt-1 flex h-7 items-center justify-end">
          {overflowing && (
            <button
              type="button"
              data-auto-loop-toggle
              onClick={toggleAutoLoop}
              aria-label={
                autoPaused ? `Resume auto-scroll for ${label}` : `Pause auto-scroll for ${label}`
              }
              aria-pressed={autoPaused}
              className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border-soft text-muted-foreground transition-colors hover:border-border hover:text-foreground focus-ring motion-reduce:hidden"
            >
              {autoPaused ? (
                <PlayIcon aria-hidden="true" className="ml-0.5 size-3 fill-current" />
              ) : (
                <PauseIcon aria-hidden="true" className="size-3 fill-current" />
              )}
            </button>
          )}
        </div>
      ) : (
        <div className="mt-1 flex items-center gap-3">
          <div
            aria-hidden="true"
            className={cn(
              "relative h-px flex-1 overflow-hidden bg-border-soft transition-opacity duration-200",
              overflowing ? "opacity-100" : "opacity-0",
            )}
          >
            <span ref={thumbRef} className="absolute top-0 left-0 block h-px w-0 bg-signal" />
          </div>
        </div>
      )}
    </div>
  );
}
