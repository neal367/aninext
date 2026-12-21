"use client";

import { ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { preload } from "react-dom";

import { usePrefersReducedMotion } from "../../hooks/use-reduced-motion";
import { getMediaTitle } from "../../lib/media-helpers";
import { HeroInfo } from "./hero-info";

import type { Media } from "@/features/anime/types/anime";

const AUTOPLAY_INTERVAL = 9000;
const SWIPE_THRESHOLD = 56;
const SLIDE_TRANSITION_MS = 1400;

function slideImage(item: Media): string | undefined {
  return item.bannerImage ?? item.coverImage.extraLarge;
}

/**
 * Static slide artwork and title panel. Kept separate from the interactive
 * shell so hover/focus pause changes do not re-render every full-bleed image
 * wrapper while the active slide has not changed.
 */
function HeroVisual({
  items,
  activeIndex,
  mountedSlides,
  reducedMotion,
  media,
}: {
  items: Media[];
  activeIndex: number;
  mountedSlides: ReadonlySet<number>;
  reducedMotion: boolean;
  media: Media;
}) {
  "use memo";
  const imageIndexes = new Set(mountedSlides);
  imageIndexes.add(activeIndex);
  return (
    <>
      <div className="pointer-events-none absolute inset-0">
        {items.map((item, i) => {
          const image = slideImage(item);
          const isCurrent = i === activeIndex;
          // Next/Image rejects `preload` combined with `loading="lazy"`. Keep
          // the LCP preload only while the first slide is current; after a
          // transition the retained slide falls back to a normal lazy image.
          const shouldPreload = i === 0 && isCurrent;

          // Every slide wrapper stays mounted so any dot jump crossfades
          // through CSS opacity; only the current/outgoing images exist.
          return (
            <div
              key={item.id}
              aria-hidden={!isCurrent}
              className="absolute inset-0 transition-opacity duration-[1400ms] ease-out"
              style={{ opacity: isCurrent ? 1 : 0 }}
            >
              {image && imageIndexes.has(i) && (
                <div
                  className={`relative h-full w-full ${
                    isCurrent && !reducedMotion ? "animate-cinematic-scale" : ""
                  }`}
                >
                  <Image
                    src={image}
                    alt=""
                    fill
                    {...(shouldPreload
                      ? { preload: true }
                      : { loading: isCurrent ? ("eager" as const) : ("lazy" as const) })}
                    fetchPriority={isCurrent ? "high" : "auto"}
                    sizes="100vw"
                    className="object-cover object-[50%_28%]"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background via-background/55 to-background/5" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-background/75 via-transparent to-transparent" />

      <div className="absolute inset-x-0 bottom-0 z-20 pb-16 sm:pb-20 lg:pb-24">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-7 lg:px-10">
          <HeroInfo key={media.id} media={media} />
        </div>
      </div>
    </>
  );
}

/**
 * Interactive controls stay separate from the visual shell so the retained
 * outgoing-slide timer and visual state updates do not re-render the control
 * bar, and hover/focus pause only touches the progress state it needs.
 */
function HeroControls({
  items,
  activeIndex,
  len,
  playing,
  effectivePlaying,
  reducedMotion,
  next,
  prevSlide,
  goTo,
  preloadSlide,
  onTogglePlay,
}: {
  items: Media[];
  activeIndex: number;
  len: number;
  playing: boolean;
  effectivePlaying: boolean;
  reducedMotion: boolean;
  next: () => void;
  prevSlide: () => void;
  goTo: (index: number) => void;
  preloadSlide: (index: number) => void;
  onTogglePlay: () => void;
}) {
  "use memo";
  return (
    <div className="absolute inset-x-0 bottom-5 z-30 sm:bottom-7">
      <div className="mx-auto flex w-full max-w-[1760px] items-center gap-5 px-4 sm:px-7 lg:px-10">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            className="flex size-10 items-center justify-center rounded-full border border-white/20 text-white/80 transition-colors hover:border-white/50 hover:text-white focus-ring"
            aria-label={playing ? "Pause slideshow" : "Play slideshow"}
            aria-pressed={playing}
          >
            {playing ? (
              <PauseIcon aria-hidden="true" className="size-3 fill-current" />
            ) : (
              <PlayIcon aria-hidden="true" className="ml-0.5 size-3 fill-current" />
            )}
          </button>
          {len > 1 && (
            <>
              <button
                type="button"
                onClick={prevSlide}
                className="flex size-10 items-center justify-center rounded-full border border-white/20 text-white/80 transition-colors hover:border-white/50 hover:text-white focus-ring"
                aria-label="Previous slide"
              >
                <ChevronLeftIcon aria-hidden="true" className="size-4" strokeWidth={1.5} />
              </button>
              <button
                type="button"
                onClick={next}
                className="flex size-10 items-center justify-center rounded-full border border-white/20 text-white/80 transition-colors hover:border-white/50 hover:text-white focus-ring"
                aria-label="Next slide"
              >
                <ChevronRightIcon aria-hidden="true" className="size-4" strokeWidth={1.5} />
              </button>
            </>
          )}
          <span className="font-mono text-[0.8125rem] tabular-nums tracking-[0.12em] text-white/75">
            {String(activeIndex + 1).padStart(2, "0")} / {String(len).padStart(2, "0")}
          </span>
        </div>

        <div role="group" aria-label="Slides" className="flex flex-1 items-center gap-1.5">
          {items.map((item, index) => {
            const isActive = index === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => goTo(index)}
                onPointerEnter={() => preloadSlide(index)}
                onFocus={() => preloadSlide(index)}
                aria-label={`Go to slide ${index + 1}`}
                aria-current={isActive ? "true" : undefined}
                className="group relative h-11 flex-1 max-w-24 cursor-pointer"
              >
                <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-white/25 transition-colors group-hover:bg-white/60" />
                {isActive && (
                  <span
                    // Restart the bar whenever the slide or play state changes,
                    // matching the timer that was just (re)scheduled. Hover
                    // pause/resume keeps this node and pauses the animation.
                    key={`${activeIndex}:${playing}`}
                    className={`absolute left-0 top-1/2 h-px -translate-y-1/2 bg-signal ${
                      reducedMotion ? "" : "animate-carousel-progress"
                    }`}
                    style={
                      reducedMotion
                        ? { width: "100%" }
                        : {
                            animationDuration: `${AUTOPLAY_INTERVAL}ms`,
                            animationPlayState: effectivePlaying ? "running" : "paused",
                          }
                    }
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function HeroCarousel({ items }: { items: Media[] }) {
  "use memo";
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(true);
  // Hovering (or focusing) the hero pauses rotation so the current title can
  // actually be read and clicked; leaving resumes without touching the
  // visitor's own play/pause choice. Keep the two sources separate so the
  // pointer leaving does not unpause a control that still has keyboard focus,
  // and let an explicit Play press clear both.
  const [hoverPaused, setHoverPaused] = useState(false);
  const [focusPaused, setFocusPaused] = useState(false);
  const effectivePlaying = playing && !hoverPaused && !focusPaused;
  const reducedMotion = usePrefersReducedMotion();
  // Only the current slide and the one fading out keep an <Image> mounted.
  // Previously all five slides rendered at once, so all five banner-sized
  // images were in the viewport and downloaded on first paint.
  const [mountedSlides, setMountedSlides] = useState<ReadonlySet<number>>(() => new Set([0]));

  const dragStartX = useRef<number | null>(null);
  const isDragging = useRef(false);
  const len = items.length;
  // A refreshed hero list can be shorter than the old one; keep rendering a
  // valid slide on the same pass the effect corrects `current`.
  const activeIndex = len > 0 ? Math.min(Math.max(current, 0), len - 1) : 0;
  const media = items[activeIndex] ?? items[0];

  const goTo = useCallback(
    (index: number) => {
      if (len === 0) return;
      const target = ((index % len) + len) % len;
      if (target === activeIndex) return;
      setCurrent(target);
    },
    [activeIndex, len],
  );

  const next = useCallback(() => goTo(activeIndex + 1), [activeIndex, goTo]);
  const prevSlide = useCallback(() => goTo(activeIndex - 1), [activeIndex, goTo]);

  // Track remaining autoplay time so pausing on hover (or tab blur) pauses the
  // CSS progress bar and the timer together. Resuming continues both from the
  // same position instead of finishing the bar early. Toggling play/pause or
  // changing slide restarts the full interval, matching the bar's keyed
  // animation restart below.
  const remainingRef = useRef(AUTOPLAY_INTERVAL);
  const startedAtRef = useRef<number | null>(null);
  const lastSlideRef = useRef(activeIndex);
  const lastPlayingRef = useRef(playing);

  // Autoplay runs unless the visitor pauses it. prefers-reduced-motion drops the
  // cinematic zoom below, but it must not silently stop the slideshow: the
  // control still said "Pause", so the carousel just looked broken.
  useEffect(() => {
    if (lastSlideRef.current !== activeIndex || lastPlayingRef.current !== playing) {
      lastSlideRef.current = activeIndex;
      lastPlayingRef.current = playing;
      remainingRef.current = AUTOPLAY_INTERVAL;
      startedAtRef.current = null;
    }
    if (len < 2 || !effectivePlaying) return;

    startedAtRef.current = Date.now();
    const timeoutId = setTimeout(next, remainingRef.current);
    return () => {
      clearTimeout(timeoutId);
      if (startedAtRef.current !== null) {
        remainingRef.current = Math.max(
          0,
          remainingRef.current - (Date.now() - startedAtRef.current),
        );
        startedAtRef.current = null;
      }
    };
  }, [activeIndex, effectivePlaying, playing, len, next]);

  // A refreshed hero list can be shorter than the old one; do not leave the
  // counter and autoplay index pointing past the new last slide.
  useEffect(() => {
    if (len > 0 && current >= len) setCurrent(0);
  }, [current, len]);

  // Retain the outgoing slide image through the crossfade, then drop it.
  useEffect(() => {
    setMountedSlides((previous) => {
      if (previous.has(activeIndex) && previous.size === 1) return previous;
      const next = new Set(previous);
      next.add(activeIndex);
      return next;
    });
    const timer = window.setTimeout(() => {
      setMountedSlides((previous) => {
        if (previous.size === 1 && previous.has(activeIndex)) return previous;
        return new Set([activeIndex]);
      });
    }, SLIDE_TRANSITION_MS);
    return () => window.clearTimeout(timer);
  }, [activeIndex]);

  // Warm the next slide after the current one settles, so autoplay crossfades
  // without preloading every banner up front.
  useEffect(() => {
    if (len < 2) return;
    const nextItem = items[(activeIndex + 1) % len];
    const nextImage = nextItem ? slideImage(nextItem) : undefined;
    if (nextImage) preload(nextImage, { as: "image" });
  }, [activeIndex, items, len]);

  const preloadSlide = useCallback(
    (index: number) => {
      if (len === 0) return;
      const item = items[((index % len) + len) % len];
      const image = item ? slideImage(item) : undefined;
      if (image) preload(image, { as: "image" });
    },
    [items, len],
  );

  const togglePlay = useCallback(() => {
    if (!playing) {
      // An explicit Play wins over the passive hover/focus pause still in
      // effect while the pointer or keyboard focus stays on this control bar.
      setHoverPaused(false);
      setFocusPaused(false);
    }
    setPlaying((value) => !value);
  }, [playing]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      prevSlide();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      next();
    } else if (event.key === "Home") {
      event.preventDefault();
      goTo(0);
    } else if (event.key === "End") {
      event.preventDefault();
      goTo(len - 1);
    }
  };

  const handleTouchStart = (event: React.TouchEvent) => {
    const touch = event.touches[0];
    if (touch) dragStartX.current = touch.clientX;
  };

  const handleTouchEnd = (event: React.TouchEvent) => {
    if (dragStartX.current === null) return;
    const touch = event.changedTouches[0];
    if (!touch) return;
    const diff = touch.clientX - dragStartX.current;
    if (Math.abs(diff) > SWIPE_THRESHOLD) {
      if (diff > 0) prevSlide();
      else next();
    }
    dragStartX.current = null;
  };

  const handleMouseDown = (event: React.MouseEvent) => {
    dragStartX.current = event.clientX;
    isDragging.current = true;
  };

  const handleMouseUp = (event: React.MouseEvent) => {
    if (!isDragging.current || dragStartX.current === null) return;
    const diff = event.clientX - dragStartX.current;
    if (Math.abs(diff) > SWIPE_THRESHOLD) {
      if (diff > 0) prevSlide();
      else next();
    }
    dragStartX.current = null;
    isDragging.current = false;
  };

  if (!media) return null;

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the carousel is a composite widget: the handlers implement drag and arrow-key paging, and it is focusable and labelled for exactly that role
    <section
      aria-roledescription="carousel"
      aria-label="Featured anime"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => {
        setHoverPaused(false);
        isDragging.current = false;
        dragStartX.current = null;
      }}
      onFocus={() => setFocusPaused(true)}
      onBlur={(event) => {
        if (
          event.relatedTarget instanceof Node &&
          event.currentTarget.contains(event.relatedTarget)
        )
          return;
        setFocusPaused(false);
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      className="relative h-[76svh] min-h-[440px] max-h-[780px] w-full cursor-grab select-none overflow-hidden bg-background focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-signal active:cursor-grabbing sm:min-h-[520px]"
    >
      <HeroVisual
        items={items}
        activeIndex={activeIndex}
        mountedSlides={mountedSlides}
        reducedMotion={reducedMotion}
        media={media}
      />

      <HeroControls
        items={items}
        activeIndex={activeIndex}
        len={len}
        playing={playing}
        effectivePlaying={effectivePlaying}
        reducedMotion={reducedMotion}
        next={next}
        prevSlide={prevSlide}
        goTo={goTo}
        preloadSlide={preloadSlide}
        onTogglePlay={togglePlay}
      />

      <p
        role="status"
        aria-live={effectivePlaying ? "off" : "polite"}
        aria-atomic="true"
        className="sr-only"
      >
        Slide {activeIndex + 1} of {len}: {getMediaTitle(media)}
      </p>
    </section>
  );
}

export function HeroCarouselSkeleton() {
  return (
    <div className="relative h-[76svh] min-h-[440px] max-h-[780px] w-full overflow-hidden bg-background sm:min-h-[520px]">
      <div className="absolute inset-0 shimmer" />
      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/50 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 z-20 pb-16 sm:pb-20 lg:pb-24">
        <div className="mx-auto w-full max-w-[1760px] px-4 sm:px-7 lg:px-10">
          <div className="max-w-2xl space-y-4">
            <div className="shimmer h-3 w-20 rounded-[2px]" />
            <div className="shimmer h-14 w-4/5 rounded-[2px] sm:h-20" />
            <div className="shimmer h-4 w-1/2 rounded-[2px]" />
            <div className="shimmer h-12 w-full max-w-xl rounded-[2px]" />
          </div>
        </div>
      </div>
    </div>
  );
}
