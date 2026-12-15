import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";

export interface RunningServer {
  baseUrl: string;
  stop: () => Promise<void>;
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address !== null ? address.port : 3217;
      server.close(() => resolve(port));
    });
  });
}

async function waitForServer(
  baseUrl: string,
  child: ChildProcess,
  getLogs: () => string,
): Promise<void> {
  let exitCode: number | null | undefined;
  child.once("exit", (code) => {
    exitCode = code;
  });

  const deadline = Date.now() + 45_000;
  while (Date.now() < deadline) {
    if (exitCode !== undefined) {
      throw new Error(`Next server exited early (${exitCode ?? "signal"}):\n${getLogs()}`);
    }
    try {
      const response = await fetch(`${baseUrl}/robots.txt`, {
        signal: AbortSignal.timeout(1_000),
      });
      if (response.ok) return;
    } catch {
      // Server not accepting connections yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  child.kill();
  throw new Error(`Timed out waiting for Next server:\n${getLogs()}`);
}

/**
 * Start the production server for browser scripts, or reuse `SMOKE_BASE_URL`.
 * Requires a previous `bun run build`.
 */
export async function startLocalServer(): Promise<RunningServer> {
  const external = process.env["SMOKE_BASE_URL"]?.trim();
  if (external) {
    return { baseUrl: external.replace(/\/+$/, ""), stop: async () => {} };
  }

  if (!existsSync(join(process.cwd(), ".next", "BUILD_ID"))) {
    throw new Error("No production build found. Run `bun run build` first.");
  }

  const port = await freePort();
  const nextBin = join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
  const child = spawn(process.execPath, [nextBin, "start", "-p", String(port), "-H", "127.0.0.1"], {
    cwd: process.cwd(),
    env: { ...process.env, NODE_ENV: "production" },
    stdio: ["ignore", "pipe", "pipe"],
  });

  let logs = "";
  const capture = (chunk: Buffer) => {
    logs = `${logs}${chunk.toString()}`.slice(-8_000);
  };
  child.stdout?.on("data", capture);
  child.stderr?.on("data", capture);

  const baseUrl = `http://127.0.0.1:${port}`;
  await waitForServer(baseUrl, child, () => logs);

  let stopped = false;
  return {
    baseUrl,
    stop: async () => {
      if (stopped || child.exitCode !== null) return;
      stopped = true;
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          child.kill("SIGKILL");
          resolve();
        }, 5_000);
        child.once("exit", () => {
          clearTimeout(timer);
          resolve();
        });
        child.kill();
      });
    },
  };
}
