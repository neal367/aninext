"use client";

import { useEffect, useEffectEvent, useState } from "react";

import { useDocumentVisible } from "./use-document-visible";

/**
 * Shared auto-retry countdown used by error boundaries and server error panels.
 *
 * Resetting `seconds` is the caller's job via `key={seconds}` (see
 * SourceErrorRetry / ErrorBoundary), so there is no prop-syncing Effect and no
 * extra stale render. The countdown pauses while the tab is hidden.
 */
export function RetryCountdown({
  seconds,
  onRetry,
  retryDelayMs = 0,
  hideAtZero = false,
}: {
  seconds: number;
  onRetry: () => void;
  retryDelayMs?: number | undefined;
  hideAtZero?: boolean | undefined;
}) {
  const [remaining, setRemaining] = useState(seconds);
  const documentVisible = useDocumentVisible();
  const retry = useEffectEvent(() => onRetry());

  useEffect(() => {
    if (!documentVisible) return;
    if (remaining > 0) {
      const timer = setTimeout(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => {
      retry();
      setRemaining(seconds);
    }, retryDelayMs);
    return () => clearTimeout(timer);
  }, [documentVisible, remaining, retryDelayMs, seconds]);

  if (hideAtZero && remaining <= 0) return null;

  return (
    <p
      role="status"
      className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-muted-foreground"
    >
      Retrying in {remaining}s
    </p>
  );
}
