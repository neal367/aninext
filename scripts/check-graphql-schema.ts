import { buildClientSchema, getIntrospectionQuery, parse, validate } from "graphql";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { dirname, join } from "node:path";

import {
  extractGraphqlDocuments,
  extractNamedTemplates,
  resolveGraphqlInterpolations,
} from "../lib/graphql-documents";

/**
 * GraphQL contract validation against AniList's schema.
 *
 * Default (`bun run check:graphql`) introspects the live endpoint and validates
 * every document in `features/anime/queries/`. `--update-snapshot` refreshes
 * the committed offline fixture, and `--offline` validates against that
 * fixture without network access (the unit-test path uses the same fixture).
 */
const ENDPOINT = process.env["ANILIST_ENDPOINT"] ?? "https://graphql.anilist.co";
const USER_AGENT = "AniNext/0.1 (+https://ani-next.vercel.app)";
const QUERY_DIR = join(process.cwd(), "features/anime/queries");
const SNAPSHOT_PATH = join(process.cwd(), "tests", "fixtures", "anilist-schema.json");
const flags = new Set(process.argv.slice(2));
const updateSnapshot = flags.has("--update-snapshot");
const offline = flags.has("--offline") && !updateSnapshot;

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

async function fetchSchemaData(): Promise<Parameters<typeof buildClientSchema>[0]> {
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
  return payload.data;
}

function readSchemaSnapshot(): Parameters<typeof buildClientSchema>[0] {
  try {
    return JSON.parse(readFileSync(SNAPSHOT_PATH, "utf8")) as Parameters<
      typeof buildClientSchema
    >[0];
  } catch (error) {
    console.error(
      `Could not read schema snapshot at ${SNAPSHOT_PATH}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
    process.exit(1);
  }
}

const schemaData = offline ? readSchemaSnapshot() : await fetchSchemaData();
if (updateSnapshot) {
  mkdirSync(dirname(SNAPSHOT_PATH), { recursive: true });
  writeFileSync(SNAPSHOT_PATH, `${JSON.stringify(schemaData, null, 2)}\n`);
  console.log(`Wrote schema snapshot to ${SNAPSHOT_PATH}`);
}

const schema = buildClientSchema(schemaData);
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

const target = offline ? `snapshot ${SNAPSHOT_PATH}` : ENDPOINT;
console.log(`GraphQL schema OK: ${count} operations validated against ${target}.`);
