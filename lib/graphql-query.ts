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
    key: `${compiled.query}:${variablesJson}`,
  };
}

/** Exposed for tests that need to exercise cache eviction without globals. */
export function clearCompiledGraphqlCache(): void {
  compiledCache.clear();
}
