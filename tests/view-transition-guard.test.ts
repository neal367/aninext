import { afterEach, describe, expect, test } from "bun:test";

import { VIEW_TRANSITION_GUARD_SCRIPT } from "@/lib/view-transition-guard";

interface FakeTransition {
  ready: Promise<unknown>;
  finished: Promise<unknown>;
  updateCallbackDone: Promise<unknown>;
  types: Set<string>;
  skipTransition: () => void;
}

type FakeNative = (options?: { update?: () => unknown; types?: string[] }) => FakeTransition;

interface FakeDocumentInstance {
  startViewTransition: (options?: { types?: string[] }) => FakeTransition;
}

const globals = globalThis as unknown as Record<string, unknown>;
let restore: (() => void) | undefined;

afterEach(() => {
  restore?.();
  restore = undefined;
});

function invalidState(message: string): Error {
  const error = new Error(message);
  error.name = "InvalidStateError";
  return error;
}

function install(native: FakeNative): FakeDocumentInstance {
  const FakeDocument = class {
    startViewTransition(options?: { update?: () => unknown; types?: string[] }) {
      return native(options);
    }
  };
  const previousDocument = globals["document"];
  const previousDocumentCtor = globals["Document"];
  globals["Document"] = FakeDocument;
  globals["document"] = new FakeDocument();
  restore = () => {
    if (previousDocument === undefined) delete globals["document"];
    else globals["document"] = previousDocument;
    if (previousDocumentCtor === undefined) delete globals["Document"];
    else globals["Document"] = previousDocumentCtor;
  };
  new Function(VIEW_TRANSITION_GUARD_SCRIPT)();
  return globals["document"] as FakeDocumentInstance;
}

function transitionWith(
  ready: Promise<unknown>,
  finished: Promise<unknown>,
  onSkip?: () => void,
): FakeTransition {
  return {
    ready,
    finished,
    updateCallbackDone: Promise.resolve(),
    types: new Set<string>(),
    skipTransition: onSkip ?? (() => {}),
  };
}

describe("view transition guard", () => {
  test("swallows benign hidden-document aborts from .finally on both promises", async () => {
    const messages = [
      "Transition was aborted because of invalid state",
      "Transition was aborted because of invalid state.",
      "Transition was aborted because of invalid state. Document hidden",
      "Transition was aborted because of invalid state. Viewport size changed",
      "Skipped ViewTransition due to document being hidden",
      "Skipping view transition because document visibility state has become hidden.",
    ];
    for (const message of messages) {
      const host = install(() =>
        transitionWith(
          Promise.reject(invalidState(message)),
          Promise.reject(invalidState(message)),
        ),
      );
      const transition = host.startViewTransition();
      let readyCleanup = false;
      let finishedCleanup = false;
      const readySettled = transition.ready.finally(() => {
        readyCleanup = true;
      });
      const finishedSettled = transition.finished.finally(() => {
        finishedCleanup = true;
      });
      await Promise.all([readySettled, finishedSettled]);
      expect(readyCleanup).toBe(true);
      expect(finishedCleanup).toBe(true);
    }
  });

  test("keeps the rejection visible to .then handlers on ready", async () => {
    const message = "Transition was aborted because of invalid state. Document hidden";
    const host = install(() =>
      transitionWith(Promise.reject(invalidState(message)), Promise.resolve()),
    );
    const transition = host.startViewTransition();
    const received = await transition.ready.then(
      () => undefined,
      (error: Error) => error,
    );
    expect(received?.name).toBe("InvalidStateError");
    expect(received?.message).toBe(message);
  });

  test("does not hide a real snapshot failure", async () => {
    const error = invalidState(
      "Transition was aborted because of invalid state. Snapshot capture failed",
    );
    const host = install(() => transitionWith(Promise.resolve(), Promise.reject(error)));
    const transition = host.startViewTransition();
    let caught: unknown;
    try {
      await transition.finished.finally(() => {});
    } catch (reason) {
      caught = reason;
    }
    expect(caught).toBe(error);
  });

  test("forwards methods and properties other than ready/finished", () => {
    let skipped = 0;
    const host = install(() =>
      transitionWith(Promise.resolve(), Promise.resolve(), () => {
        skipped += 1;
      }),
    );
    const transition = host.startViewTransition();
    transition.skipTransition();
    expect(skipped).toBe(1);
  });

  test("is idempotent", () => {
    const host = install(() => transitionWith(Promise.resolve(), Promise.resolve()));
    const first = (globals["Document"] as { prototype: { startViewTransition: unknown } }).prototype
      .startViewTransition;
    new Function(VIEW_TRANSITION_GUARD_SCRIPT)();
    const second = (globals["Document"] as { prototype: { startViewTransition: unknown } })
      .prototype.startViewTransition;
    expect(second).toBe(first);
    const transition = host.startViewTransition();
    expect(transition.ready).toBeInstanceOf(Promise);
  });
});
