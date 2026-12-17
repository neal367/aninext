"use client";

import { useRouter } from "next/navigation";

import { RetryButton } from "./error-panel";
import { RetryCountdown } from "./retry-countdown";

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
  if (seconds === undefined) {
    return <RetryButton onRetry={() => router.refresh()} />;
  }
  return (
    <RetryCountdown
      key={seconds}
      seconds={seconds}
      onRetry={() => router.refresh()}
      retryDelayMs={250}
    />
  );
}
