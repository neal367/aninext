import { buildClientSchema, getIntrospectionQuery, parse, validate } from "graphql";
import { readdirSync, readFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { join } from "node:path";

import {
  extractGraphqlDocuments,
  extractNamedTemplates,
  resolveGraphqlInterpolations,
} from "../lib/graphql-documents";

/**
 * Opt-in live contract check: validates every GraphQL document in
 * `features/anime/queries/` against AniList's current introspection schema.
 *
 * Response payloads are already validated by ArkType at runtime; this catches
 * query/field/argument drift (renamed fields, removed enum values, wrong arg
 * names) before deploying instead of on the first live request. It needs
 * network access and spends no AniList quota beyond one introspection request,
 * so it is not part of `verify`.
 *
 * Usage: `bun run check:graphql` (set ANILIST_ENDPOINT to target another host).
 */
const ENDPOINT = process.env["ANILIST_ENDPOINT"] ?? "https://graphql.anilist.co";
const USER_AGENT = "AniNext/0.1 (+https://ani-next.vercel.app)";
const QUERY_DIR = join(process.cwd(), "features/anime/queries");

const sources = readdirSync(QUERY_DIR)
  .filter((file) => file.endsWith(".ts"))
  .sort()
  .map((file) => ({
    file,
    source: readFileSync(join(QUERY_DIR, file), "utf8"),
  }));
const templates = extractNamedTemplates(sources.map(({ source }) => source));

/**
 * POST JSON over node:http(s) rather than fetch: Bun's global fetch currently
 * stalls against graphql.anilist.co on Windows (TLS handshake), while Node's
 * http stack works under both runtimes.
 */
function postJson(
  endpoint: string,
  payload: unknown,
  timeoutMs: number,
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const url = new URL(endpoint);
    const body = JSON.stringify(payload);
    const request = (url.protocol === "http:" ? http : https).request(
      url,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "User-Agent": USER_AGENT,
          "Content-Length": Buffer.byteLength(body),
        },
        timeout: timeoutMs,
      },
      (response) => {
        let text = "";
        response.setEncoding("utf8");
        response.on("data", (chunk: string) => {
          text += chunk;
        });
        response.on("end", () => resolve({ status: response.statusCode ?? 0, body: text }));
      },
    );
    request.on("timeout", () => request.destroy(new Error(`timed out after ${timeoutMs}ms`)));
    request.on("error", reject);
    request.end(body);
  });
}

let response: { status: number; body: string };
try {
  response = await postJson(
    ENDPOINT,
    {
      query: getIntrospectionQuery({
        // Descriptions and directive metadata are irrelevant to validating
        // queries and make the introspection response much larger/slower.
        descriptions: false,
        schemaDescription: false,
        specifiedByUrl: false,
        directiveIsRepeatable: false,
        inputValueDeprecation: false,
      }),
    },
    45_000,
  );
} catch (error) {
  console.error(
    `GraphQL schema introspection request failed: ${
      error instanceof Error ? error.message : String(error)
    }`,
  );
  process.exit(1);
}
if (response.status < 200 || response.status >= 300) {
  console.error(`GraphQL schema introspection failed: HTTP ${response.status}`);
  process.exit(1);
}
const payload = JSON.parse(response.body) as {
  data?: Parameters<typeof buildClientSchema>[0];
  errors?: Array<{ message: string }>;
};
if (!payload.data) {
  console.error(
    `GraphQL schema introspection returned no data: ${
      payload.errors?.map((error) => error.message).join("; ") ?? "unknown error"
    }`,
  );
  process.exit(1);
}

const schema = buildClientSchema(payload.data);
const failures: string[] = [];
let count = 0;

for (const { file, source } of sources) {
  for (const document of extractGraphqlDocuments(source)) {
    const text = resolveGraphqlInterpolations(document.source, templates);
    try {
      const parsed = parse(text);
      const errors = validate(schema, parsed);
      if (errors.length > 0) {
        failures.push(`${file} ${document.name}:\n  ${errors.map((e) => e.message).join("\n  ")}`);
      }
      count += 1;
    } catch (error) {
      failures.push(
        `${file} ${document.name}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}

if (failures.length > 0) {
  console.error(`GraphQL schema validation failed:\n\n${failures.join("\n\n")}`);
  process.exit(1);
}

console.log(`GraphQL schema OK: ${count} operations validated against ${ENDPOINT}.`);
