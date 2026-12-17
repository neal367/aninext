import { test as base, expect } from "@playwright/test";

import { startFakeAniList } from "../scripts/fake-anilist";
import { startLocalServer } from "../scripts/local-server";

interface WorkerFixtures {
  smokeServer: { baseUrl: string };
}

interface TestFixtures {
  smokeBaseUrl: string;
}

/**
 * Worker-scoped local server + fake AniList fixture, shared by the smoke and
 * a11y specs. `SMOKE_BASE_URL` targets a deployed server instead (real AniList).
 */
export const test = base.extend<TestFixtures, WorkerFixtures>({
  smokeServer: [
    async ({}, provide) => {
      const fakeAniList = process.env["SMOKE_BASE_URL"]?.trim() ? null : await startFakeAniList();
      if (fakeAniList) process.env["ANILIST_ENDPOINT"] = fakeAniList.endpoint;
      let server: Awaited<ReturnType<typeof startLocalServer>>;
      try {
        server = await startLocalServer();
      } catch (error) {
        await fakeAniList?.stop();
        throw error;
      }
      fakeAniList?.setAssetBaseUrl(server.baseUrl);
      try {
        await provide({ baseUrl: server.baseUrl });
      } finally {
        await server.stop();
        await fakeAniList?.stop();
      }
    },
    { scope: "worker" },
  ],
  smokeBaseUrl: async ({ smokeServer }, provide) => {
    await provide(smokeServer.baseUrl);
  },
});

export { expect };
