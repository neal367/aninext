import { BotIdClient } from "botid/client";
import { GeistSerif } from "geist/font/serif/variable";
import { Suspense } from "react";

import { ClientBootstrap } from "@/components/client-bootstrap";
import { OfflineBanner } from "@/components/offline-banner";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader, SiteHeaderFallback } from "@/components/site-header";
import { SiteMobileNav } from "@/components/site-mobile-nav";
import { ScrollToTopButton } from "@/components/ui/scroll-to-top-button";
import { SiteAnalytics } from "@/components/ui/site-analytics";
import { SearchCommand } from "@/features/anime/components/search/search-command";
import { PLATFORM_LABEL_SCRIPT } from "@/lib/platform-script";
import { SITE_URL } from "@/lib/site";
import { VIEW_TRANSITION_GUARD_SCRIPT } from "@/lib/view-transition-guard";

import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "AniNext",
    template: "%s — AniNext",
  },
  description: "What to watch next. A quiet index of anime and manga worth your evening.",
  metadataBase: new URL(SITE_URL),
  // The root opengraph-image supplies the card; this just asks X/Twitter for
  // the large format. Pages that set their own openGraph keep their own images.
  twitter: { card: "summary_large_image" },
};

// Server Action posts land on the page route that invoked them, and the
// command palette is available on every route. Any path omitted here makes
// checkBotId classify real users as bots, so protect every POST.
const BOT_PROTECTED_ROUTES = [{ path: "/*", method: "POST" }];

// BotID's client script is served by Vercel's BotID routing. Anywhere else the
// challenge request 404s, and the SDK's patched fetch then waits on a challenge
// that never arrives — which silently stalls the Server Action it is attached
// to. Mount it only where that routing exists.
const BOTID_ENABLED = process.env["VERCEL"] === "1";

export const viewport: Viewport = {
  themeColor: "#060606",
  colorScheme: "dark",
};

// The shared shell must stay prerenderable. Request-specific work remains
// behind Suspense in the route segments; `"navigation"` would be too strict
// here because /airing reads cookies and redirects.
export const ensureStatic = "shell";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${GeistSerif.variable} dark`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        {/* Must run before the streamed HTML's inline reveal scripts call
            document.startViewTransition(); see lib/view-transition-guard.ts. */}
        <script dangerouslySetInnerHTML={{ __html: VIEW_TRANSITION_GUARD_SCRIPT }} />
        {/* Sets data-platform before the command-palette shortcut label paints. */}
        <script dangerouslySetInnerHTML={{ __html: PLATFORM_LABEL_SCRIPT }} />
        {/* Every cover, banner and trailer poster comes straight from a remote
            host (images are unoptimized), so warm DNS+TLS before the first <img>
            is parsed. Verified against a live payload: artwork is s4.anilist.co,
            trailer posters are i.ytimg.com, and streaming favicons are
            www.google.com. React hoists these into the head;
            ReactDOM.preconnect() from a Server Component emits nothing in Next 16. */}
        <link rel="preconnect" href="https://s4.anilist.co" crossOrigin="" />
        <link rel="preconnect" href="https://i.ytimg.com" crossOrigin="" />
        <link rel="preconnect" href="https://www.google.com" crossOrigin="" />
        {/* Turbopack ignores the instrumentation-client file convention, so the
            BotID challenge is mounted here instead. Reads are protected;
            page views stay CDN-cached. */}
        {BOTID_ENABLED && <BotIdClient protect={BOT_PROTECTED_ROUTES} />}
      </head>
      <body className="font-sans antialiased">
        <SearchCommand />
        <div className="flex min-h-screen flex-col">
          <a
            href="#main-content"
            className="sr-only z-[100] rounded-sm bg-background px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
          >
            Skip to content
          </a>
          <Suspense fallback={<SiteHeaderFallback />}>
            <SiteHeader />
          </Suspense>
          <Suspense fallback={null}>
            <ClientBootstrap />
          </Suspense>
          <main
            id="main-content"
            className="min-w-0 flex-1 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-0"
          >
            {children}
          </main>
          <SiteFooter />
          <Suspense fallback={null}>
            <SiteMobileNav />
          </Suspense>
          <Suspense fallback={null}>
            <ScrollToTopButton />
          </Suspense>
        </div>
        <OfflineBanner />
        <SiteAnalytics />
      </body>
    </html>
  );
}
