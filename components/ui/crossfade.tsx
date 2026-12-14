import { ViewTransition } from "react";

/**
 * Page-level transition. Untyped navigations (tab switches, refresh) get a
 * plain opacity crossfade; links tagged with `transitionTypes` (see
 * `lib/routes` call sites: cards forward, back-links backward) slide in the
 * matching direction, per the Next.js view-transitions guide.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition
      enter={{
        "nav-forward": "nav-forward-in",
        "nav-back": "nav-back-in",
        default: "page-fade-in",
      }}
      exit={{
        "nav-forward": "nav-forward-out",
        "nav-back": "nav-back-out",
        default: "page-fade-out",
      }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}

/**
 * Same-place, different-content crossfade. Pair with a `key` that changes when
 * the content swaps (e.g. the selected airing day) so the old and new content
 * crossfade instead of animating in place.
 */
export function Crossfade({
  children,
  name = "content-swap",
}: {
  children: React.ReactNode;
  name?: string;
}) {
  return (
    <ViewTransition name={name} share="auto" enter="auto" default="none">
      {children}
    </ViewTransition>
  );
}
