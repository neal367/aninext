import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

void mock.module("server-only", () => ({}));

let actionHeaderPresent = true;
let checkBotIdImpl: () => Promise<{ isBot: boolean; isVerifiedBot: boolean }> = async () => ({
  isBot: false,
  isVerifiedBot: false,
});
let checks = 0;

void mock.module("next/headers", () => ({
  headers: async () =>
    new Headers(actionHeaderPresent ? { "next-action": "test-action" } : undefined),
}));
void mock.module("botid/server", () => ({
  checkBotId: async () => {
    checks += 1;
    return checkBotIdImpl();
  },
}));

const { allowReadAction } = await import("@/features/anime/lib/allow-read-action");

const originalVercel = process.env["VERCEL"];

beforeEach(() => {
  actionHeaderPresent = true;
  checks = 0;
  checkBotIdImpl = async () => ({ isBot: false, isVerifiedBot: false });
  delete process.env["VERCEL"];
});

afterEach(() => {
  if (originalVercel === undefined) delete process.env["VERCEL"];
  else process.env["VERCEL"] = originalVercel;
});

describe("allowReadAction", () => {
  test("lets a non-action render through without calling BotID", async () => {
    actionHeaderPresent = false;
    expect(await allowReadAction()).toBe(true);
    expect(checks).toBe(0);
  });

  test("allows a human action and refuses a bot action", async () => {
    expect(await allowReadAction()).toBe(true);
    checkBotIdImpl = async () => ({ isBot: true, isVerifiedBot: false });
    expect(await allowReadAction()).toBe(false);
    checkBotIdImpl = async () => ({ isBot: true, isVerifiedBot: true });
    expect(await allowReadAction()).toBe(true);
    expect(checks).toBe(3);
  });

  test("fails closed on Vercel when verification throws", async () => {
    process.env["VERCEL"] = "1";
    checkBotIdImpl = async () => {
      throw new Error("BotID unavailable");
    };

    expect(await allowReadAction()).toBe(false);
  });

  test("keeps working outside Vercel when verification is unavailable", async () => {
    delete process.env["VERCEL"];
    checkBotIdImpl = async () => {
      throw new Error("no Vercel runtime");
    };

    expect(await allowReadAction()).toBe(true);
  });
});
