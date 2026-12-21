import { describe, expect, test } from "bun:test";
import { buildClientSchema, parse, validate } from "graphql";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import {
  extractGraphqlDocuments,
  extractNamedTemplates,
  resolveGraphqlInterpolations,
} from "@/lib/graphql-documents";
import { compileGraphqlQuery } from "@/lib/graphql-query";

const QUERY_DIR = join(process.cwd(), "features/anime/queries");
const SNAPSHOT_PATH = join(process.cwd(), "tests", "fixtures", "anilist-schema.json");

/**
 * Offline GraphQL schema contract.
 *
 * `bun run check:graphql` validates against the live AniList endpoint but needs
 * network and is opt-in. The pinned introspection snapshot lets `bun test` catch
 * renamed fields, wrong argument names and removed enum values locally. Refresh
 * the snapshot with `bun run update:graphql-schema` after an intentional schema
 * change.
 */
describe("AniList GraphQL schema contract", () => {
  test("every source and compiled document validates against the pinned schema", () => {
    const schemaData = JSON.parse(readFileSync(SNAPSHOT_PATH, "utf8")) as Parameters<
      typeof buildClientSchema
    >[0];
    const schema = buildClientSchema(schemaData);

    const sources = readdirSync(QUERY_DIR)
      .filter((file) => file.endsWith(".ts"))
      .sort()
      .map((file) => ({
        file,
        source: readFileSync(join(QUERY_DIR, file), "utf8"),
      }));
    const templates = extractNamedTemplates(sources.map(({ source }) => source));
    const failures: string[] = [];
    let count = 0;

    for (const { file, source } of sources) {
      for (const document of extractGraphqlDocuments(source)) {
        const text = resolveGraphqlInterpolations(document.source, templates);
        const compiled = compileGraphqlQuery(text);
        count += 1;

        for (const [label, query] of [
          ["source", text],
          ["compiled", compiled.query],
        ] as const) {
          try {
            for (const error of validate(schema, parse(query))) {
              failures.push(`${file} ${document.name} (${label}): ${error.message}`);
            }
          } catch (error) {
            failures.push(
              `${file} ${document.name} (${label}): ${
                error instanceof Error ? error.message : String(error)
              }`,
            );
          }
        }
      }
    }

    expect(failures).toEqual([]);
    expect(count).toBeGreaterThanOrEqual(40);
  });
});
