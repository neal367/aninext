"use client";

import { catchError, type ErrorInfo } from "next/error";
import { useEffect, useEffectEvent, useState } from "react";

import { ErrorPanel, RetryButton } from "@/components/ui/error-panel";
import { KIND_COPY, isRetryingKind, sourceErrorInfo } from "@/lib/source-error";

function RateLimitCountdown({ seconds, onTick }: { seconds: number; onTick: () => void }) {
  const [remaining, setRemaining] = useState(seconds);
  // The countdown effect should not restart when the parent passes a new retry
  // callback; useEffectEvent reads the latest callback from inside the effect.
  const onCountdownEnd = useEffectEvent(() => onTick());

  useEffect(() => {
    setRemaining(seconds);
  }, [seconds]);

  useEffect(() => {
    if (remaining > 0) {
      const timer = setTimeout(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
      return () => clearTimeout(timer);
    }
    // Keep retrying every countdown window when the fault outlives one attempt.

    // Re-arming locally is deliberate: a failed retry can reuse this same
    // boundary instance (and error object), so props alone cannot restart it.
    const timer = setTimeout(() => {
      onCountdownEnd();
      setRemaining(seconds);
    }, 0);
    return () => clearTimeout(timer);
  }, [remaining, seconds]);

  if (remaining <= 0) return null;
  return (
    <p className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-muted-foreground">
      Retrying in {remaining}s
    </p>
  );
}

function ErrorFallback(props: { title: string }, { error, retry }: ErrorInfo) {
  const err = error instanceof Error ? error : new Error(String(error));
  // This fallback only sees errors that escape a Server/Client boundary. Server
  // reads usually render <SourceErrorPanel> directly (safe-read.ts); the
  // structural classifier still handles wrapped/cross-bundle AniList errors
  // when a Client Component or Server Action throws one.
  const info = sourceErrorInfo(error);
  const copy = info ? KIND_COPY[info.kind] : null;

  const isMinifiedRscError =
    err.message.includes("Minified React error #441") ||
    err.message.includes("react.dev/errors/441") ||
    err.message.includes("Server Components render");

  const body =
    copy?.body ??
    (isMinifiedRscError
      ? "The source is temporarily unavailable. Try again shortly."
      : err.message || "An unexpected error occurred.");

  const isRetrying = info ? isRetryingKind(info.kind) : false;

  return (
    <div className="mx-auto flex w-full max-w-2xl items-center justify-center px-1 py-10">
      <ErrorPanel
        title={copy?.title ?? props.title}
        message={body}
        action={
          isRetrying ? (
            <RateLimitCountdown
              seconds={Math.max(1, Math.min(info?.retryAfterSeconds ?? 30, 60))}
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
