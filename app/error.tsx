"use client";

import { useEffect } from "react";

import { ErrorPanel, RetryButton } from "@/components/ui/error-panel";

/**
 * Last-resort route boundary.
 *
 * Its markup comes from the shared ErrorPanel so it matches the boundaries
 * deeper in the tree; what stays local is the handling — this one has no error
 * classification (a Server Component failure arrives stripped to a digest) and
 * uses `retry` so a failed Server Component read is actually refetched.
 */
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  // Reported once per mounted boundary. Our own boundaries already surface the
  // message they classify, so this is the last-resort record, not a per-render one.
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex min-h-[55vh] w-full max-w-xl flex-col items-center justify-center px-4">
      <ErrorPanel
        title="Couldn't load this page"
        message="The data source did not respond. Try again in a moment."
        action={<RetryButton onRetry={retry} />}
      />
    </div>
  );
}
