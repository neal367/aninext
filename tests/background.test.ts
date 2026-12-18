import { describe, expect, test } from "bun:test";

import { runInBackground } from "@/lib/background";

describe("runInBackground", () => {
  test("runs work and routes rejections to the error callback without throwing", async () => {
    let observed: unknown;
    let settled = false;
    runInBackground(
      Promise.reject(new Error("mirror failed")).finally(() => {
        settled = true;
      }),
      (error) => {
        observed = error;
      },
    );
    await Promise.resolve();
    await Promise.resolve();
    expect(settled).toBe(true);
    expect(observed).toBeInstanceOf(Error);
    expect((observed as Error).message).toBe("mirror failed");
  });

  test("swallows errors thrown by the error callback", async () => {
    let settled = false;
    runInBackground(
      Promise.reject(new Error("mirror failed")).finally(() => {
        settled = true;
      }),
      () => {
        throw new Error("observer exploded");
      },
    );
    await Promise.resolve();
    await Promise.resolve();
    expect(settled).toBe(true);
  });

  test("accepts resolving tasks silently", async () => {
    let called = false;
    runInBackground(Promise.resolve("ok"), () => {
      called = true;
    });
    await Promise.resolve();
    expect(called).toBe(false);
  });
});
