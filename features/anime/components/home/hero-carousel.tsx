"use client";

import { PauseIcon, PlayIcon } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

import { usePrefersReducedMotion } from "../../hooks/use-reduced-motion";
import { HeroInfo } from "./hero-info";

import type { Media } from "@/features/anime/types/anime";

const AUTOPLAY_INTERVAL = 9000;
const SWIPE_THRESHOLD = 56;

export function HeroCarousel({ items }: { items: Media[] }) {
  "use memo";
  const [current, setCurrent] = useState(0);
  // Slides that are still fading out. Keeping this list for the opacity
  // transition's lifetime prevents rapid next/prev presses from unmounting a
  // half-faded photo instead of letting it finish fading to zero.
  const [outgoing, setOutgoing] = useState<number[]>([]);
  const [isPlaying, setIsPlaying] = useState(true);
  // Hovering (or focusing) the hero pauses rotation so the current title can
  // actually be read and clicked; leaving resumes without touching the
  // visitor's own play/pause choice.
  const [hoverPaused, setHoverPaused] = useState(false);
  const effectivePlaying = isPlaying && !hoverPaused;
  const reducedMotion = usePrefersReducedMotion();

  const dragStartX = useRef<number | null>(null);
  const isDragging = useRef(false);
  const len = items.length;
  const media = items[current] ?? items[0];

  const goTo = useCallback(
    (index: number) => {
      const target = (index + len) % len;
      if (target === current) return;
      setOutgoing((ids) => (ids.includes(current) ? ids : [...ids, current]));
      setCurrent(target);
    },
    [current, len],
  );

  const next = useCallback(() => goTo(current + 1), [current, goTo]);
  const prevSlide = useCallback(() => goTo(current - 1), [current, goTo]);

  useEffect(() => {
    if (outgoing.length === 0) return;
    const timer = setTimeout(() => setOutgoing([]), 1450);
    return () => clearTimeout(timer);
  }, [outgoing]);

  // Autoplay runs unless the visitor pauses it. prefers-reduced-motion drops the
  // cinematic zoom below, but it must not silently stop the slideshow: the
  // control still said "Pause", so the carousel just looked broken.
  useEffect(() => {
    if (len < 2 || !effectivePlaying) return;

    // One timeout per slide: the countdown bar is a CSS animation, so nothing
    // re-renders while it runs.
    const timeoutId = setTimeout(next, AUTOPLAY_INTERVAL);
    return () => clearTimeout(timeoutId);
  }, [current, effectivePlaying, len, next]);

  // A refreshed hero list can be shorter than the old one; do not leave the
  // counter and autoplay index pointing past the new last slide.
  useEffect(() => {
    if (len > 0 && current >= len) setCurrent(0);
  }, [current, len]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      prevSlide();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      next();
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
      onFocus={() => setHoverPaused(true)}
      onBlur={() => setHoverPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      className="relative h-[76svh] min-h-[440px] max-h-[780px] w-full cursor-grab select-none overflow-hidden bg-background focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-signal active:cursor-grabbing sm:min-h-[520px]"
    >
      <div className="pointer-events-none absolute inset-0">
        {items.map((item, i) => {
          const image = item.bannerImage ?? item.coverImage.extraLarge;
          const isCurrent = i === current;
          const isOutgoing = outgoing.includes(i);
          const isAdjacent = i === (current + 1) % len || i === (current - 1 + len) % len;
          if (!(isCurrent || isOutgoing || isAdjacent)) return null;

          return (
            <div
              key={item.id}
              className="absolute inset-0 transition-opacity duration-[1400ms] ease-out"
              style={{ opacity: isCurrent ? 1 : 0 }}
            >
              {image && (
                <div
                  className={`relative h-full w-full ${
                    isCurrent && !reducedMotion ? "animate-cinematic-scale" : ""
                  }`}
                >
                  <Image
                    src={image}
                    alt=""
                    fill
                    priority={i === 0 || isCurrent}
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

      <div className="absolute inset-x-0 bottom-5 z-30 sm:bottom-7">
        <div className="mx-auto flex w-full max-w-[1760px] items-center gap-5 px-4 sm:px-7 lg:px-10">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((value) => !value)}
              className="flex size-10 items-center justify-center rounded-full border border-white/20 text-white/80 transition-colors hover:border-white/50 hover:text-white focus-ring"
              aria-label={isPlaying ? "Pause slideshow" : "Play slideshow"}
              aria-pressed={isPlaying}
            >
              {isPlaying ? (
                <PauseIcon className="size-3 fill-current" />
              ) : (
                <PlayIcon className="ml-0.5 size-3 fill-current" />
              )}
            </button>
            <span className="font-mono text-[0.8125rem] tabular-nums tracking-[0.12em] text-white/75">
              {String(current + 1).padStart(2, "0")} / {String(len).padStart(2, "0")}
            </span>
          </div>

          <div className="flex flex-1 items-center gap-1.5">
            {items.map((item, index) => {
              const isActive = index === current;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => goTo(index)}
                  aria-label={`Go to slide ${index + 1}`}
                  aria-current={isActive ? "true" : undefined}
                  className="group relative h-11 flex-1 max-w-24 cursor-pointer"
                >
                  <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-white/25 transition-colors group-hover:bg-white/60" />
                  {isActive && (
                    <span
                      // Restart the bar whenever the slide or play state changes,
                      // matching the timer that was just (re)scheduled.
                      key={`${current}:${isPlaying}`}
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
