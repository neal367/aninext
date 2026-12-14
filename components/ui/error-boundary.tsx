"use client";

import { catchError, type ErrorInfo } from "next/error";
import { useEffect, useState } from "react";

import { ErrorPanel, RetryButton } from "@/components/ui/error-panel";
import { AniListError } from "@/lib/anilist-errors";
import { KIND_COPY, isRetryingKind } from "@/lib/source-error";

function RateLimitCountdown({ seconds, onTick }: { seconds: number; onTick: () => void }) {
  const [remaining, setRemaining] = useState(seconds);

  useEffect(() => {
    const timer = setInterval(() => {
      setRemaining((value) => {
        if (value <= 1) {
          clearInterval(timer);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (remaining === 0) onTick();
  }, [remaining, onTick]);

  if (remaining <= 0) return null;
  return (
    <p className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-muted-foreground">
      Retrying in {remaining}s
    </p>
  );
}

function ErrorFallback(props: { title: string }, { error, retry }: ErrorInfo) {
  const err = error as Error & { digest?: string };
  // This label only lands for an error thrown by a Client Component: one thrown
  // from a Server Component reaches us as a generic message plus a `digest`.
  // Degraded reads are rendered as <SourceErrorPanel> on the server instead
  // (features/anime/lib/safe-read.ts) so the copy below still shows up.
  const anilistErr = err instanceof AniListError ? err : null;
  const copy = anilistErr ? KIND_COPY[anilistErr.kind] : null;

  const isMinifiedRscError =
    typeof err.message === "string" &&
    (err.message.includes("Minified React error #441") ||
      err.message.includes("react.dev/errors/441") ||
      err.message.includes("Server Components render"));

  const body =
    copy?.body ??
    (isMinifiedRscError
      ? "The source is temporarily unavailable. Try again shortly."
      : err.message || "An unexpected error occurred.");

  const isRateLimited = anilistErr ? isRetryingKind(anilistErr.kind) : false;

  return (
    <div className="mx-auto flex w-full max-w-2xl items-center justify-center px-1 py-10">
      <ErrorPanel
        title={copy?.title ?? props.title}
        message={body}
        action={
          isRateLimited ? (
            <RateLimitCountdown
              seconds={Math.min(anilistErr?.retryAfterSeconds ?? 30, 60)}
              onTick={() => retry()}
            />
          ) : (
            <RetryButton onRetry={() => retry()} />
          )
        }
      />
    </div>
  );
}

/**
 * Toolbar-sized boundary for a non-critical async chrome leaf (filters,
 * optional rails). Falling back to a one-line retry keeps the surrounding
 * toolbar and results usable when AniList cannot answer an optional read.
 */
function InlineErrorFallback(props: { title: string }, { retry }: ErrorInfo) {
  return (
    <div
      role="alert"
      className="flex min-h-11 items-center gap-3 rounded-[2px] bg-surface-1/60 px-3 font-mono text-[0.75rem] uppercase tracking-[0.1em] text-muted-foreground"
    >
      <span className="min-w-0 truncate">{props.title}</span>
      <button
        type="button"
        onClick={() => retry()}
        className="ml-auto inline-flex min-h-9 shrink-0 items-center rounded-[2px] px-1 text-signal transition-colors hover:text-foreground focus-ring"
      >
        Retry
      </button>
    </div>
  );
}

/** Boundary for anything that can still *throw*: a retryable panel with a digest. */
export const ErrorBoundary = catchError(ErrorFallback);

/** Compact boundary for optional toolbar/section chrome. */
export const InlineErrorBoundary = catchError(InlineErrorFallback);
