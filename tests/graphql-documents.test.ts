import { describe, expect, test } from "bun:test";

import {
  extractGraphqlDocuments,
  extractNamedTemplates,
  resolveGraphqlInterpolations,
} from "@/lib/graphql-documents";

describe("extractGraphqlDocuments", () => {
  test("finds operations regardless of the constant name", () => {
    const source = `
      const READER = \`
        query Reader($id: Int) {
          Media(id: $id) { id }
        }
      \`;
    `;
    const documents = extractGraphqlDocuments(source);
    expect(documents).toHaveLength(1);
    expect(documents[0]?.name).toBe("Reader");
    expect(documents[0]?.source).toContain("query Reader");
  });

  test("ignores non-operation templates and comments mentioning queries", () => {
    const source = `
      const prose = "query for large accounts";
      const other = \`
        # This query comment has a word query but no operation
        fragment Card on Media { id }
      \`;
      const actual = \`query Actual { Page { media { id } } }\`;
    `;
    const names = extractGraphqlDocuments(source).map((document) => document.name);
    expect(names).toEqual(["Actual"]);
  });

  test("extracts multiple documents from one module", () => {
    const source = `
      const A = \`query A { Page { media { id } } }\`;
      const B = \`\n  query B($id: Int) { Media(id: $id) { id } }\n\`;
    `;
    expect(extractGraphqlDocuments(source).map((document) => document.name)).toEqual(["A", "B"]);
  });

  test("expands named field-fragment interpolations recursively", () => {
    const sources = [
      `const CARD = \`id \${SUMMARY}\`;`,
      `const SUMMARY = \`title { romaji }\`;`,
      `const QUERY = \`query Q { Page { media { \${CARD} } } }\`;`,
    ];
    const templates = extractNamedTemplates(sources);
    const query = extractGraphqlDocuments(sources[2] ?? "")[0]?.source ?? "";
    const resolved = resolveGraphqlInterpolations(query, templates);
    expect(resolved).toContain("media { id title { romaji } }");
    expect(resolved).not.toContain("${");
  });

  test("resolves fragment aliases to another named template", () => {
    const sources = [
      `const CARD = \`id title\`;`,
      `const ALIAS = CARD;`,
      `const QUERY = \`query Q { Page { media { \${ALIAS} } } }\`;`,
    ];
    const templates = extractNamedTemplates(sources);
    const query = extractGraphqlDocuments(sources[2] ?? "")[0]?.source ?? "";
    expect(resolveGraphqlInterpolations(query, templates)).toContain("media { id title }");
  });
});
