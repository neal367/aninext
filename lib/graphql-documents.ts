/**
 * Extracts GraphQL operation documents from a TypeScript/TSX source string.
 *
 * Queries in this repo live as template literals in `features/anime/queries/`
 * (with `#` comments and `schema` interpolations like `${MEDIA_CARD_FIELDS}`).
 * Parsing every template literal that contains an operation declaration is
 * more robust than matching `const *_QUERY =` — renaming a constant or moving
 * a document must not silently escape the query-contract tests.
 */
export interface GraphqlDocument {
  /** Operation name declared in the document. */
  name: string;
  /** Raw template contents, including comments and interpolations. */
  source: string;
}

const OPERATION_NAME = /\b(?:query|mutation|subscription)\s+([A-Za-z_][A-Za-z0-9_]*)/;
const TEMPLATE_LITERAL = /`([\s\S]*?)`/g;

export function extractGraphqlDocuments(source: string): GraphqlDocument[] {
  const documents: GraphqlDocument[] = [];
  for (const match of source.matchAll(TEMPLATE_LITERAL)) {
    const body = match[1];
    if (!body) continue;
    const withoutComments = body.replace(/#[^\n]*/g, "");
    if (!/\b(?:query|mutation|subscription)\b/.test(withoutComments)) continue;
    const name = OPERATION_NAME.exec(withoutComments)?.[1];
    if (!name) continue;
    documents.push({ name, source: body });
  }
  return documents;
}

const NAMED_TEMPLATE = /\bconst\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*`([\s\S]*?)`\s*;/g;
const TEMPLATE_ALIAS = /\bconst\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([A-Za-z_][A-Za-z0-9_]*)\s*;/g;

/** Named backtick constants across query modules (used to expand `${FRAGMENT}`). */
export function extractNamedTemplates(sources: readonly string[]): Map<string, string> {
  const templates = new Map<string, string>();
  for (const source of sources) {
    for (const match of source.matchAll(NAMED_TEMPLATE)) {
      const name = match[1];
      const body = match[2];
      if (name && body !== undefined) templates.set(name, body);
    }
  }
  // Resolve simple aliases such as `const LANDING_MEDIA_FIELDS = MEDIA_CARD_FIELDS;`
  // so fragment interpolations that go through an alias still expand.
  const aliases: Array<[string, string]> = [];
  for (const source of sources) {
    for (const match of source.matchAll(TEMPLATE_ALIAS)) {
      const name = match[1];
      const target = match[2];
      if (name && target) aliases.push([name, target]);
    }
  }
  for (let pass = 0; pass < aliases.length; pass += 1) {
    let changed = false;
    for (const [name, target] of aliases) {
      const body = templates.get(target);
      if (body !== undefined && templates.get(name) !== body) {
        templates.set(name, body);
        changed = true;
      }
    }
    if (!changed) break;
  }
  return templates;
}

/** Expand simple `${NAME}` field-fragment interpolations for GraphQL parsing. */
export function resolveGraphqlInterpolations(
  template: string,
  templates: ReadonlyMap<string, string>,
): string {
  let resolved = template;
  for (let pass = 0; pass < 12; pass += 1) {
    const next = resolved.replace(
      /\$\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}/g,
      (match: string, name: string) => templates.get(name) ?? match,
    );
    if (next === resolved) break;
    resolved = next;
  }
  return resolved;
}
