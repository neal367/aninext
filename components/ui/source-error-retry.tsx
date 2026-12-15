"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { RetryButton } from "./error-panel";

/**
 * Recovery affordance for a server-rendered source-error panel.
 *
 * Retryable failures (rate limit / open circuit) count down and refresh the
 * current route automatically, then restart the countdown if the section is
 * still throttled — so a long session recovers on its own instead of staying
 * stuck on an error until the reader reloads. Non-retryable failures get an
 * explicit Try again button that refreshes the route on demand.
 */
export function SourceErrorRetry({ seconds }: { seconds?: number | undefined }) {
  const router = useRouter();
  const [remaining, setRemaining] = useState(seconds ?? 0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (seconds === undefined) return;
    setRemaining(seconds);
  }, [seconds]);

  useEffect(() => {
    const updateVisibility = () => setVisible(document.visibilityState === "visible");
    updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);
    return () => document.removeEventListener("visibilitychange", updateVisibility);
  }, []);

  useEffect(() => {
    if (seconds === undefined || !visible) return;
    if (remaining > 0) {
      const timer = setTimeout(() => setRemaining(remaining - 1), 1000);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => {
      router.refresh();
      setRemaining(seconds);
    }, 250);
    return () => clearTimeout(timer);
  }, [remaining, router, seconds, visible]);

  if (seconds === undefined) {
    return <RetryButton onRetry={() => router.refresh()} />;
  }

  return (
    <p
      role="status"
      className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-muted-foreground"
    >
      Retrying in {remaining}s
    </p>
  );
}
