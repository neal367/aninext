import { describe, expect, test } from "bun:test";
import { Kind, parse, visit, type OperationDefinitionNode } from "graphql";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { MAX_OPERATION_COST } from "@/lib/anilist-admission";
import {
  extractGraphqlDocuments,
  extractNamedTemplates,
  resolveGraphqlInterpolations,
} from "@/lib/graphql-documents";
import { compileGraphqlQuery } from "@/lib/graphql-query";

/**
 * Static guardrails for the query layer. They complement the runtime origin
 * budget tests: any new GraphQL operation must stay named, uniquely keyed,
 * bounded, and behind an explicit remote-cache profile (or a helper whose
 * callers are cached).
 */
const QUERY_DIR = join(process.cwd(), "features/anime/queries");
const files = readdirSync(QUERY_DIR)
  .filter((file) => file.endsWith(".ts"))
  .sort();

/** Helpers that fetch/parse on behalf of one or more cached callers. */
const UNCACHED_HELPERS = new Set([
  "readAniList",
  "fetchAiringPage",
  "fetchAiringDayBatch",
  "fetchAiringDayPairBatch",
  "fetchWeekCountsBatch",
  "fetchWeekCountsPage",
  "fetchCalendarBatch",
  "fetchCalendarPage",
  "getDateWindowLanding",
]);

interface FunctionStart {
  name: string;
  index: number;
}

function functionStarts(source: string): FunctionStart[] {
  const starts: FunctionStart[] = [];
  const re = /\bfunction\s+([A-Za-z_][A-Za-z0-9_]*)\s*(?:<[^>]*>)?\s*\(/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source))) {
    const name = match[1];
    if (name) starts.push({ name, index: match.index });
  }
  return starts;
}

function nearestFunctionBefore(starts: FunctionStart[], index: number): FunctionStart | null {
  let nearest: FunctionStart | null = null;
  for (const start of starts) {
    if (start.index < index) nearest = start;
    else break;
  }
  return nearest;
}

function allQuerySources(): { file: string; source: string }[] {
  return files.map((file) => ({
    file,
    source: readFileSync(join(QUERY_DIR, file), "utf8"),
  }));
}

describe("GraphQL query contracts", () => {
  test("every operation is named and operation names are unique", () => {
    const seen = new Map<string, string>();
    let count = 0;

    for (const { file, source } of allQuerySources()) {
      for (const document of extractGraphqlDocuments(source)) {
        // GraphQL comments can contain prose ("…query for large accounts");
        // strip them before looking for operation declarations.
        const text = document.source.replace(/#[^\n]*/g, "");
        expect(text).not.toMatch(/\bquery\s*[({]/);
        const operations = [...text.matchAll(/\bquery\s+([A-Za-z_][A-Za-z0-9_]*)/g)];
        expect(operations).toHaveLength(1);
        const name = operations[0]?.[1];
        if (!name) continue;
        count += 1;
        const owner = seen.get(name);
        if (owner) throw new Error(`duplicate GraphQL operation ${name} in ${owner} and ${file}`);
        seen.set(name, file);
      }
    }

    expect(count).toBeGreaterThanOrEqual(40);
  });

  test("literal pagination stays within AniList's 50-per-page ceiling", () => {
    let boundedValues = 0;
    for (const { file, source } of allQuerySources()) {
      for (const match of source.matchAll(/\b(?:perPage|first):\s*(\d+)/g)) {
        boundedValues += 1;
        const value = Number(match[1]);
        if (value > 50) {
          throw new Error(`${file} requests ${value} items per page (max 50)`);
        }
      }
    }
    expect(boundedValues).toBeGreaterThan(20);
  });

  test("every origin fetch sits behind a cached function with tags and a profile", () => {
    const missing: string[] = [];

    for (const { file, source } of allQuerySources()) {
      const starts = functionStarts(source);
      for (const match of source.matchAll(/\banilistFetch\s*(?:<[^>]*>)?\s*\(/g)) {
        const index = match.index ?? 0;
        const owner = nearestFunctionBefore(starts, index);
        if (!owner) {
          missing.push(`${file}: anilistFetch outside any function`);
          continue;
        }
        if (UNCACHED_HELPERS.has(owner.name)) continue;
        const next = starts.find((start) => start.index > owner.index);
        const segment = source.slice(owner.index, next?.index ?? source.length);
        if (
          !segment.includes('"use cache: remote"') ||
          !segment.includes("cacheTag(") ||
          !segment.includes("cacheLife(")
        ) {
          missing.push(`${file}: ${owner.name} calls anilistFetch without cache directives`);
        }
      }
    }

    expect(missing).toEqual([]);
  });

  test("uncached fetch helpers are only called from cached functions", () => {
    const violations: string[] = [];

    for (const { file, source } of allQuerySources()) {
      const starts = functionStarts(source);
      for (const helper of UNCACHED_HELPERS) {
        const callRe = new RegExp(`\\b${helper}\\s*\\(`, "g");
        for (const match of source.matchAll(callRe)) {
          const index = match.index ?? 0;
          const before = source.slice(Math.max(0, index - 12), index);
          if (/function\s+$/.test(before)) continue;
          const owner = nearestFunctionBefore(starts, index);
          if (!owner) continue;
          if (helper === "readAniList" && UNCACHED_HELPERS.has(owner.name)) continue;
          const prefix = source.slice(owner.index, index);
          if (!prefix.includes('"use cache: remote"')) {
            violations.push(`${file}: ${owner.name} calls ${helper} without cache`);
          }
        }
      }
    }

    expect(violations).toEqual([]);
  });

  test("cached query functions take normalized primitive cache-key arguments", () => {
    const violations: string[] = [];
    const directive = /^\s*"use cache: remote";\s*$/gm;
    for (const { file, source } of allQuerySources()) {
      const starts = functionStarts(source);
      for (const match of source.matchAll(directive)) {
        const index = match.index ?? 0;
        const owner = nearestFunctionBefore(starts, index);
        if (!owner) continue;
        const openParen = source.indexOf("(", owner.index);
        let depth = 0;
        let closeParen = openParen;
        for (let cursor = openParen; cursor < source.length; cursor += 1) {
          if (source[cursor] === "(") depth += 1;
          else if (source[cursor] === ")") {
            depth -= 1;
            if (depth === 0) {
              closeParen = cursor;
              break;
            }
          }
        }
        const params = source.slice(openParen + 1, closeParen).replace(/\s+/g, " ");
        // Defaults and object-shaped arguments produce different cache keys for
        // equivalent calls; cache boundaries must receive normalized primitives.
        if (params.includes("=") || params.includes("{")) {
          violations.push(`${file}: ${owner.name} takes non-canonical cache args (${params})`);
        }
      }
    }
    expect(violations).toEqual([]);
  });

  test("airing pagination loops stay bounded", () => {
    const source = readFileSync(join(QUERY_DIR, "airing.ts"), "utf8");
    const maxWeek = Number(/const MAX_AIRING_PAGES = (\d+)/.exec(source)?.[1]);
    const maxDay = Number(/const MAX_AIRING_DAY_PAGES = (\d+)/.exec(source)?.[1]);
    expect(maxWeek).toBeGreaterThan(0);
    expect(maxWeek).toBeLessThanOrEqual(12);
    expect(maxDay).toBeGreaterThan(0);
    expect(maxDay).toBeLessThanOrEqual(12);
  });

  test("every operation is syntactically valid, read-only, and has no dead variables or duplicate keys", () => {
    const sources = allQuerySources();
    const templates = extractNamedTemplates(sources.map(({ source }) => source));
    const failures: string[] = [];

    for (const { file, source } of sources) {
      for (const document of extractGraphqlDocuments(source)) {
        const text = resolveGraphqlInterpolations(document.source, templates);
        const compiled = compileGraphqlQuery(text);
        let operation: OperationDefinitionNode | undefined;

        try {
          const ast = parse(text);
          // The compiled wire form must stay syntactically identical to the
          // source authoring form.
          parse(compiled.query);
          operation = ast.definitions.find(
            (definition): definition is OperationDefinitionNode =>
              definition.kind === Kind.OPERATION_DEFINITION,
          );
        } catch (error) {
          failures.push(`${file} ${document.name}: ${(error as Error).message}`);
          continue;
        }
        if (!operation) {
          failures.push(`${file} ${document.name}: no operation definition`);
          continue;
        }
        if (operation.operation !== "query") {
          failures.push(
            `${file} ${document.name}: ${operation.operation} is not allowed (read-only app)`,
          );
        }
        if (!compiled.query.includes("query")) {
          failures.push(`${file} ${document.name}: compiler lost operation keyword`);
        }

        const declared = new Set(
          (operation.variableDefinitions ?? []).map((definition) => definition.variable.name.value),
        );
        const used = new Set<string>();
        const duplicateKeys: string[] = [];

        visit(operation, {
          Variable(node) {
            used.add(node.name.value);
          },
          SelectionSet(node) {
            const keys = new Set<string>();
            for (const selection of node.selections) {
              if (selection.kind !== Kind.FIELD) continue;
              const responseKey = selection.alias?.value ?? selection.name.value;
              if (keys.has(responseKey)) duplicateKeys.push(responseKey);
              keys.add(responseKey);
            }
          },
        });

        for (const name of declared) {
          if (!used.has(name)) failures.push(`${file} ${document.name}: unused variable $${name}`);
        }
        for (const name of used) {
          if (!declared.has(name))
            failures.push(`${file} ${document.name}: undefined variable $${name}`);
        }
        for (const key of duplicateKeys) {
          failures.push(`${file} ${document.name}: duplicate response key "${key}"`);
        }
      }
    }

    expect(failures).toEqual([]);
  });

  test("root selection costs match the scheduler estimate and stay within its cap", () => {
    const sources = allQuerySources();
    const templates = extractNamedTemplates(sources.map(({ source }) => source));
    const failures: string[] = [];

    for (const { file, source } of sources) {
      for (const document of extractGraphqlDocuments(source)) {
        const text = resolveGraphqlInterpolations(document.source, templates);
        const compiled = compileGraphqlQuery(text);
        let operation: OperationDefinitionNode | undefined;
        try {
          const ast = parse(text);
          operation = ast.definitions.find(
            (definition): definition is OperationDefinitionNode =>
              definition.kind === Kind.OPERATION_DEFINITION,
          );
        } catch {
          continue; // Syntax failures are reported by the AST validity test.
        }
        if (!operation) continue;

        const rootSelections = operation.selectionSet.selections.length;
        if (compiled.estimatedCost !== rootSelections) {
          failures.push(
            `${file} ${document.name}: estimated cost ${compiled.estimatedCost} !== root selections ${rootSelections}`,
          );
        }
        if (compiled.estimatedCost > MAX_OPERATION_COST) {
          failures.push(
            `${file} ${document.name}: estimated cost ${compiled.estimatedCost} > ${MAX_OPERATION_COST}`,
          );
        }
      }
    }

    expect(failures).toEqual([]);
  });

  test("static selection budgets stay bounded for every operation", () => {
    const sources = allQuerySources();
    const templates = extractNamedTemplates(sources.map(({ source }) => source));
    const MAX_FIELDS_PER_OPERATION = 240;
    const MAX_SELECTION_DEPTH = 8;
    const violations: string[] = [];

    for (const { file, source } of sources) {
      for (const document of extractGraphqlDocuments(source)) {
        const text = resolveGraphqlInterpolations(document.source, templates);
        let operation: OperationDefinitionNode | undefined;
        try {
          const ast = parse(text);
          operation = ast.definitions.find(
            (definition): definition is OperationDefinitionNode =>
              definition.kind === Kind.OPERATION_DEFINITION,
          );
        } catch {
          continue; // Syntax failures are reported by the previous test.
        }
        if (!operation) continue;

        let fields = 0;
        let depth = 0;
        visit(operation, {
          Field: {
            enter(_node, _key, _parent, _path, ancestors) {
              fields += 1;
              const selectionAncestors = ancestors.filter(
                (ancestor) =>
                  ancestor && "kind" in ancestor && ancestor.kind === Kind.SELECTION_SET,
              );
              depth = Math.max(depth, selectionAncestors.length);
            },
          },
        });
        if (fields > MAX_FIELDS_PER_OPERATION) {
          violations.push(
            `${file} ${document.name}: ${fields} field selections > ${MAX_FIELDS_PER_OPERATION}`,
          );
        }
        if (depth > MAX_SELECTION_DEPTH) {
          violations.push(
            `${file} ${document.name}: selection depth ${depth} > ${MAX_SELECTION_DEPTH}`,
          );
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
