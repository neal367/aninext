"use client";

import dynamic from "next/dynamic";

/**
 * Lazy entry point for the Markdown renderer. react-markdown + remark-gfm
 * are ~90 KB raw — the heaviest leaf on review/thread routes — and the body
 * sits below the fold, so the chunk loads after first paint instead of
 * competing with hydration of the shell.
 */
export const ReviewBody = dynamic(() => import("./review-body").then((mod) => mod.ReviewBody), {
  ssr: false,
  loading: () => (
    <p className="mt-6 text-[0.95rem] leading-7 text-muted-foreground">Loading text…</p>
  ),
});
