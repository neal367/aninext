/**
 * GraphQL wire preparation: compile static operation documents into a
 * canonical, compact form and derive a stable request identity.
 *
 * The query layer builds documents from template literals for readability.
 * Sending that raw text wastes bytes on comments/indentation and makes
 * semantically identical requests miss dedup/stale lookup when whitespace or
 * variable property order differs. Compiling once per document gives:
 *
 * - a minified document sent over the wire;
 * - a deterministic operation name and 64-bit query fingerprint for traces;
 * - a canonical variable JSON (sorted keys, undefined fields dropped) so
 *   `{ page: 2, type: "ANIME" }` and `{ type: "ANIME", page: 2 }` share one
 *   request identity.
 *
 * This is a GraphQL lexical normalizer, not a parser. It understands strings,
 * block strings, comments and commas; it never rewrites string contents.
 */

export interface CompiledGraphqlQuery {
  /** Minified document with comments, commas and redundant whitespace removed. */
  readonly query: string;
  /** Operation name extracted from the compiled document, or "anonymous". */
  readonly operation: string;
  /** Deterministic 64-bit fingerprint (16 hex chars) for tracing. */
  readonly queryHash: string;
  /** Bytes saved versus the submitted source. */
  readonly minifiedBytes: number;
  /**
   * Estimated quota units consumed by the document: one per root-level
   * selection/alias. AniList charges complex queries by root alias, so this is
   * the scheduler's starting cost before response headers refine it.
   */
  readonly estimatedCost: number;
}

const COMPILED_LIMIT = 256;
const compiledCache = new Map<string, CompiledGraphqlQuery>();
const OPERATION_PATTERN = /\b(?:query|mutation|subscription)\s+([A-Za-z_][A-Za-z0-9_]*)/;

function isNameChar(char: string | undefined): boolean {
  if (!char) return false;
  const code = char.charCodeAt(0);
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    code === 95
  );
}

function endsWithNameChar(token: string): boolean {
  return isNameChar(token.at(-1));
}

function needsSpace(previous: string, next: string): boolean {
  // Adjacent name/number characters would merge into one token. Punctuators
  // (braces, parentheses, colons, brackets, `$`, `@`, spread, quotes) safely
  // separate tokens without whitespace.
  return endsWithNameChar(previous) && isNameChar(next.at(0));
}

/** Minify one GraphQL document without altering string or block-string values. */
export function minifyGraphqlDocument(source: string): string {
  const tokens: string[] = [];
  let gap = false;
  let index = 0;
  const length = source.length;

  const push = (token: string) => {
    if (!token) return;
    const previous = tokens.at(-1);
    if (gap && previous && needsSpace(previous, token)) tokens.push(" ");
    gap = false;
    tokens.push(token);
  };

  while (index < length) {
    const char = source[index];

    if (char === " " || char === "\t" || char === "\n" || char === "\r") {
      gap = true;
      index += 1;
      continue;
    }

    if (char === ",") {
      // GraphQL commas are insignificant whitespace; they still separate tokens.
      gap = true;
      index += 1;
      continue;
    }

    if (char === "#") {
      gap = true;
      index += 1;
      while (index < length && source[index] !== "\n" && source[index] !== "\r") index += 1;
      continue;
    }

    if (char === '"') {
      const start = index;
      if (source.startsWith('"""', index)) {
        index += 3;
        while (index < length) {
          if (source.startsWith('"""', index)) {
            // Count preceding backslashes: an odd count escapes the delimiter.
            let backslashes = 0;
            for (let cursor = index - 1; cursor >= start && source[cursor] === "\\"; cursor -= 1)
              backslashes += 1;
            if (backslashes % 2 === 0) {
              index += 3;
              break;
            }
          }
          index += 1;
        }
      } else {
        index += 1;
        while (index < length) {
          if (source[index] === "\\") {
            index += 2;
            continue;
          }
          if (source[index] === '"') {
            index += 1;
            break;
          }
          index += 1;
        }
      }
      push(source.slice(start, index));
      continue;
    }

    // Collect a run until the next separator/structural character we handle.
    const start = index;
    while (index < length) {
      const next = source[index];
      if (
        next === " " ||
        next === "\t" ||
        next === "\n" ||
        next === "\r" ||
        next === "," ||
        next === "#" ||
        next === '"'
      ) {
        break;
      }
      index += 1;
    }
    push(source.slice(start, index));
  }

  return tokens.join("");
}

/** Deterministic 64-bit non-cryptographic fingerprint for tracing and keys. */
export function fingerprintGraphql(text: string): string {
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    first = Math.imul(first ^ code, 0x01000193);
    second = Math.imul(second ^ code, 0x85ebca6b);
    second ^= second >>> 13;
  }
  return `${(first >>> 0).toString(16).padStart(8, "0")}${(second >>> 0)
    .toString(16)
    .padStart(8, "0")}`;
}

function extractOperation(query: string): string {
  return OPERATION_PATTERN.exec(query)?.[1] ?? "anonymous";
}

interface GraphqlToken {
  kind: "name" | "string" | "punct";
  value: string;
}

function isNameStart(char: string | undefined): boolean {
  if (!char) return false;
  const code = char.charCodeAt(0);
  return (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95;
}

/** Minimal tokenizer for structural counting on already-minified documents. */
function tokenizeMinifiedGraphql(query: string): GraphqlToken[] {
  const tokens: GraphqlToken[] = [];
  let index = 0;
  const length = query.length;

  while (index < length) {
    const char = query[index];
    if (char === " " || char === "\t" || char === "\n" || char === "\r") {
      index += 1;
      continue;
    }
    if (char === '"') {
      const start = index;
      if (query.startsWith('"""', index)) {
        index += 3;
        while (index < length) {
          if (query.startsWith('"""', index)) {
            let backslashes = 0;
            for (let cursor = index - 1; cursor >= start && query[cursor] === "\\"; cursor -= 1)
              backslashes += 1;
            if (backslashes % 2 === 0) {
              index += 3;
              break;
            }
          }
          index += 1;
        }
      } else {
        index += 1;
        while (index < length) {
          if (query[index] === "\\") {
            index += 2;
            continue;
          }
          if (query[index] === '"') {
            index += 1;
            break;
          }
          index += 1;
        }
      }
      tokens.push({ kind: "string", value: query.slice(start, index) });
      continue;
    }
    if (isNameStart(char)) {
      const start = index;
      index += 1;
      while (index < length && isNameChar(query[index])) index += 1;
      tokens.push({ kind: "name", value: query.slice(start, index) });
      continue;
    }
    if (char === "." && query.startsWith("...", index)) {
      tokens.push({ kind: "punct", value: "..." });
      index += 3;
      continue;
    }
    tokens.push({ kind: "punct", value: char ?? "" });
    index += 1;
  }

  return tokens;
}

function skipBalancedTokens(
  tokens: readonly GraphqlToken[],
  startIndex: number,
  open: string,
  close: string,
): number {
  let depth = 0;
  for (let index = startIndex; index < tokens.length; index += 1) {
    const value = tokens[index]?.value;
    if (value === open) depth += 1;
    else if (value === close) {
      depth -= 1;
      if (depth === 0) return index + 1;
    }
  }
  return tokens.length;
}

function skipDirectives(tokens: readonly GraphqlToken[], startIndex: number): number {
  let index = startIndex;
  while (tokens[index]?.value === "@") {
    index += 2;
    if (tokens[index]?.value === "(") index = skipBalancedTokens(tokens, index, "(", ")");
  }
  return index;
}

function countSelectionSetFields(
  tokens: readonly GraphqlToken[],
  openIndex: number,
): { count: number; nextIndex: number } {
  let index = openIndex + 1;
  let count = 0;

  while (index < tokens.length) {
    const token = tokens[index];
    if (!token) break;
    if (token.value === "}") return { count, nextIndex: index + 1 };

    if (token.value === "...") {
      index += 1;
      const next = tokens[index];
      if (next?.kind === "name") {
        if (next.value === "on") {
          index += 1;
          if (tokens[index]?.kind === "name") index += 1;
        } else {
          // A named fragment spread resolves to at least one root field.
          count += 1;
          index += 1;
        }
      }
      index = skipDirectives(tokens, index);
      if (tokens[index]?.value === "{") {
        const nested = countSelectionSetFields(tokens, index);
        count += nested.count;
        index = nested.nextIndex;
      }
      continue;
    }

    if (token.kind === "name") {
      count += 1;
      index += 1;
      if (tokens[index]?.value === ":") {
        // alias: fieldName — the field name is not another selection.
        index += 2;
      }
      if (tokens[index]?.value === "(") index = skipBalancedTokens(tokens, index, "(", ")");
      index = skipDirectives(tokens, index);
      if (tokens[index]?.value === "{") {
        index = skipBalancedTokens(tokens, index, "{", "}");
      }
      continue;
    }

    index += 1;
  }

  return { count, nextIndex: index };
}

/**
 * Estimate one GraphQL operation's quota weight from its root selections.
 *
 * AniList charges complex queries more than one rate-limit unit; live probes
 * show the drop equals the number of aliased root fields (e.g. seven for the
 * homepage feed). Root counts are static, so this baseline needs no network
 * round trip and avoids under-reserving before response headers are learned.
 */
export function estimateGraphqlOperationCost(query: string): number {
  const tokens = tokenizeMinifiedGraphql(query);
  let parenDepth = 0;
  let bracketDepth = 0;

  for (let index = 0; index < tokens.length; index += 1) {
    const value = tokens[index]?.value;
    if (value === "(") parenDepth += 1;
    else if (value === ")") parenDepth = Math.max(0, parenDepth - 1);
    else if (value === "[") bracketDepth += 1;
    else if (value === "]") bracketDepth = Math.max(0, bracketDepth - 1);
    else if (value === "{" && parenDepth === 0 && bracketDepth === 0) {
      const { count } = countSelectionSetFields(tokens, index);
      return Math.max(1, count);
    }
  }

  return 1;
}

function rememberCompiled(source: string, compiled: CompiledGraphqlQuery): void {
  if (compiledCache.size >= COMPILED_LIMIT) {
    const oldest = compiledCache.keys().next().value;
    if (oldest !== undefined) compiledCache.delete(oldest);
  }
  compiledCache.set(source, compiled);
}

/** Compile a static GraphQL document once and cache the canonical form. */
export function compileGraphqlQuery(source: string): CompiledGraphqlQuery {
  const cached = compiledCache.get(source);
  if (cached) return cached;

  const query = minifyGraphqlDocument(source);
  const compiled: CompiledGraphqlQuery = {
    query,
    operation: extractOperation(query),
    queryHash: fingerprintGraphql(query),
    minifiedBytes: Math.max(0, source.length - query.length),
    estimatedCost: estimateGraphqlOperationCost(query),
  };
  rememberCompiled(source, compiled);
  return compiled;
}

function normalizeVariable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizeVariable);
  if (value !== null && typeof value === "object") {
    const candidate = value as { toJSON?: unknown };
    if (typeof candidate.toJSON === "function") {
      return normalizeVariable((candidate.toJSON as () => unknown)());
    }
    const record = value as Record<string, unknown>;
    const normalized: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      const item = record[key];
      if (item !== undefined) normalized[key] = normalizeVariable(item);
    }
    return normalized;
  }
  return value;
}

/**
 * Canonical JSON for GraphQL variables: object keys sorted recursively,
 * undefined properties omitted (JSON semantics), array order preserved.
 */
export function stableVariablesJson(variables: Record<string, unknown>): string {
  return JSON.stringify(normalizeVariable(variables)) ?? "{}";
}

export interface AnilistRequestIdentity {
  /** Minified document to send over the wire. */
  query: string;
  operation: string;
  queryHash: string;
  variablesJson: string;
  /** Static quota estimate from the document's root selections. */
  estimatedCost: number;
  /** Stable identity shared by in-flight dedup and the last-good caches. */
  key: string;
}

export function compileAnilistRequest(
  query: string,
  variables: Record<string, unknown>,
): AnilistRequestIdentity {
  const compiled = compileGraphqlQuery(query);
  const variablesJson = stableVariablesJson(variables);
  return {
    query: compiled.query,
    operation: compiled.operation,
    queryHash: compiled.queryHash,
    variablesJson,
    estimatedCost: compiled.estimatedCost,
    key: `${compiled.query}:${variablesJson}`,
  };
}

/** Exposed for tests that need to exercise cache eviction without globals. */
export function clearCompiledGraphqlCache(): void {
  compiledCache.clear();
}
