import { describe, expect, test } from "bun:test";

import {
  clearCompiledGraphqlCache,
  compileAnilistRequest,
  compileGraphqlQuery,
  fingerprintGraphql,
  minifyGraphqlDocument,
  stableVariablesJson,
} from "@/lib/graphql-query";

describe("GraphQL query compilation", () => {
  test("minifies whitespace, comments and commas without touching strings", () => {
    const source = `# leading comment
      query Media($id: Int, $search: String) { # inline comment
        Media(id: $id, search: $search) {
          id, title { romaji }
          description(asHtml: true)
        }
      }
    `;

    expect(minifyGraphqlDocument(source)).toBe(
      "query Media($id:Int$search:String){Media(id:$id search:$search){id title{romaji}description(asHtml:true)}}",
    );
  });

  test("preserves string, escaped quote, and block string content", () => {
    const source = `query Search {
      a: Page { media(search: "a, b # not a comment") { id } }
      b: Page { media(search: "say \\"hi\\"") { id } }
      c: Page { media(search: """
        block # stays
        verbatim, really
      """) { id } }
    }`;
    const minified = minifyGraphqlDocument(source);

    expect(minified).toContain('"a, b # not a comment"');
    expect(minified).toContain('"say \\"hi\\""');
    expect(minified).toContain('"""');
    expect(minified).toContain("block # stays");
    expect(minified).toContain("verbatim, really");
    expect(minified).not.toContain("leading");
  });

  test("compiles once, extracts the operation, and fingerprints stably", () => {
    clearCompiledGraphqlCache();
    const spaced = `query Example($id: Int) {
      Media(id: $id) { id }
    }`;
    const compact = "query Example($id:Int){Media(id:$id){id}}";

    const first = compileGraphqlQuery(spaced);
    const second = compileGraphqlQuery(compact);
    expect(first.query).toBe(compact);
    expect(second.query).toBe(compact);
    expect(first.operation).toBe("Example");
    expect(first.queryHash).toBe(second.queryHash);
    expect(first.queryHash).toHaveLength(16);
    expect(first.minifiedBytes).toBeGreaterThan(0);
    expect(fingerprintGraphql("a")).not.toBe(fingerprintGraphql("b"));
  });

  test("stable variable JSON ignores key order and undefined properties", () => {
    expect(stableVariablesJson({ page: 2, type: "ANIME", genre: undefined })).toBe(
      '{"page":2,"type":"ANIME"}',
    );
    expect(stableVariablesJson({ type: "ANIME", page: 2 })).toBe(
      stableVariablesJson({ page: 2, type: "ANIME" }),
    );
    expect(stableVariablesJson({ nested: { b: 2, a: [1, { z: 1, y: 2 }] } })).toBe(
      '{"nested":{"a":[1,{"y":2,"z":1}],"b":2}}',
    );
  });

  test("request identity matches across formatting and variable order", () => {
    const first = compileAnilistRequest(
      `query Browse($page: Int) {\n  Page(page: $page) { media { id } }\n}`,
      { page: 2, type: "ANIME" },
    );
    const second = compileAnilistRequest("query Browse($page:Int){Page(page:$page){media{id}}}", {
      type: "ANIME",
      page: 2,
    });

    expect(first.query).toBe(second.query);
    expect(first.operation).toBe("Browse");
    expect(first.queryHash).toBe(second.queryHash);
    expect(first.variablesJson).toBe(second.variablesJson);
    expect(first.key).toBe(second.key);
  });

  test("estimates quota cost from root selections and aliases", () => {
    const multi = compileGraphqlQuery(`
      query Multi($id: Int) {
        a: Page { media { id } }
        b: Media(id: $id) { id }
        c: Page { media { id } }
      }
    `);
    expect(multi.estimatedCost).toBe(3);
    expect(compileGraphqlQuery("{ Media(id: 1) { id } }").estimatedCost).toBe(1);
    expect(compileGraphqlQuery("query").estimatedCost).toBe(1);
    expect(
      compileGraphqlQuery('query Edge { a { b } c(arg: { x: 1 }) d(text: "}{, #") }').estimatedCost,
    ).toBe(3);
  });

  test("anonymous documents keep the anonymous operation label", () => {
    expect(compileGraphqlQuery("{ Media(id: 1) { id } }").operation).toBe("anonymous");
  });
});
