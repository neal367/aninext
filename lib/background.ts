import { waitUntil } from "@vercel/functions";

/**
 * Runs best-effort side work after the response no longer depends on it.
 *
 * On Vercel `waitUntil` keeps the invocation alive until the promise settles;
 * outside a request context (local dev, tests, non-Vercel hosts) it resolves to
 * undefined and the work simply runs in the background. Errors are swallowed
 * after the optional callback so a failed mirror write or webhook can never
 * become an unhandled rejection.
 */
export function runInBackground(task: Promise<unknown>, onError?: (error: unknown) => void): void {
  const handled = task.catch((error: unknown) => {
    try {
      onError?.(error);
    } catch {
      // A failing observer callback must not turn the handled task into a new
      // unhandled rejection.
    }
  });
  try {
    waitUntil(handled);
  } catch {
    // No Vercel invocation context — the attached catch already handled failure.
  }
}
