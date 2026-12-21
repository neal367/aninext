import "server-only";
import { cacheTag, cacheLife } from "next/cache";

import { AniListError } from "@/lib/anilist-errors";

import { ANIME_CACHE } from "../anime-cache";
import { compactEdges } from "../lib/anime-nodes";
import { franchiseBatchResponseSchema, franchiseResponseSchema } from "../lib/anime-schemas";
import { compareFranchiseNodes, type FranchiseEntry } from "../lib/franchise";
import { RELATIONS_SUBFIELDS, readAniList } from "./shared";

import type { Media, MediaType, RelationEdge } from "../types/anime";

// The franchise view only needs the current title and its relation graph; the
// full detail batch would drag characters, staff, and recommendations along.
const FRANCHISE_MEDIA_FIELDS = `
  id
  type
  title { romaji english userPreferred }
  coverImage { large medium color }
  bannerImage
  format
  seasonYear
  episodes
  chapters
  volumes
  status
  averageScore
  startDate { year month day }
  genres
  relations {
    ${RELATIONS_SUBFIELDS}
  }
`;

const FRANCHISE_QUERY = `
  query Franchise($id: Int, $type: MediaType) {
    Media(id: $id, type: $type) {
      ${FRANCHISE_MEDIA_FIELDS}
    }
  }
`;

// One request expands a whole frontier of the franchise graph. The old walk
// fetched each node separately (up to 15 sequential origin calls, paced apart);
// `Page.media(id_in:)` returns the same relation fields for a batch of ids,
// cutting a cold watch-order page to a handful of requests.
const FRANCHISE_BATCH_QUERY = `
  query FranchiseBatch($ids: [Int], $page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      media(id_in: $ids) {
        ${FRANCHISE_MEDIA_FIELDS}
      }
    }
  }
`;

export interface Franchise {
  media: Media | null;
  relations: RelationEdge[];
}

export async function getFranchise(id: number, mediaType: MediaType = "ANIME"): Promise<Franchise> {
  return getFranchiseCached(id, mediaType === "MANGA" ? "MANGA" : "ANIME");
}

async function getFranchiseCached(id: number, mediaType: MediaType): Promise<Franchise> {
  "use cache: remote";
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.detail(id),
    ANIME_CACHE.franchise(id),
    ANIME_CACHE.subSection(id, "relations"),
  );
  cacheLife("detail");

  try {
    const parsed = await readAniList(franchiseResponseSchema, FRANCHISE_QUERY, {
      id,
      type: mediaType,
    });

    return {
      media: parsed.Media,
      relations: compactEdges(parsed.Media?.relations.edges),
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) {
      return { media: null, relations: [] };
    }
    throw error;
  }
}

interface FranchiseGraph {
  media: Media | null;
  entries: FranchiseEntry[];
  /** True when depth/budget caps left part of the graph unexplored. */
  truncated: boolean;
}

const FRANCHISE_MAX_DEPTH = 3;

const FRANCHISE_MAX_EXPANSIONS = 15;

// Each batch request carries this many frontier nodes. Two batches at the cap
// cover the same 15 expansions as 15 individual calls.
const FRANCHISE_BATCH_SIZE = 8;

// Main-chain relations expand before side content, so the expansion budget
// is spent reaching sequels/prequels rather than specials and spin-offs.
const FRANCHISE_RELATION_PRIORITY: Record<string, number> = {
  SEQUEL: 0,
  PREQUEL: 0,
  PARENT: 1,
  ADAPTATION: 1,
  SOURCE: 2,
  SUMMARY: 3,
  SIDE_STORY: 4,
  SPIN_OFF: 4,
  CHARACTER: 5,
  ALTERNATIVE: 5,
  COMPILATION: 6,
  CONTAINS: 6,
  SAME_UNIVERSE: 6,
  OTHER: 7,
};

function relationPriority(relationType: string): number {
  return FRANCHISE_RELATION_PRIORITY[relationType] ?? 7;
}

/**
 * Transitive franchise graph over `Media.relations`.
 *
 * AniList relation graphs are star-shaped around source titles, but sequel
 * chains only connect through their neighbours, so one hop from a mid-chain
 * title misses cousins. Expansion is a priority walk (main-chain relations
 * first, earliest releases next): every discovered title is included in the
 * timeline, while upstream expansions are capped at 15 nodes — a hub like
 * One Piece lists ~65 direct relations, all shown, without paying an
 * unbounded crawl. Side branches stop at depth 3; sequel/prequel chains
 * keep expanding past it within the same budget. Expansions are fetched in
 * batches of `FRANCHISE_BATCH_SIZE` via `Page.media(id_in:)`; a failed batch
 * (rate limit, timeout) degrades the remaining frontier to leaves and marks
 * the graph truncated instead of failing the page.
 */
export async function getFranchiseGraph(
  id: number,
  mediaType: MediaType = "ANIME",
  includeAll = false,
): Promise<FranchiseGraph> {
  return getFranchiseGraphCached(
    id,
    mediaType === "MANGA" ? "MANGA" : "ANIME",
    includeAll === true,
  );
}

async function getFranchiseGraphCached(
  id: number,
  mediaType: MediaType,
  includeAll: boolean,
): Promise<FranchiseGraph> {
  "use cache: remote";
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.detail(id),
    ANIME_CACHE.franchise(id),
    ANIME_CACHE.subSection(id, "relations"),
  );
  cacheLife("detail");

  const root = await getFranchise(id, mediaType);
  if (!root.media) return { media: null, entries: [], truncated: false };

  const rootType = root.media.type ?? mediaType;
  const eligible = (nodeType: string | undefined) => includeAll || nodeType === rootType;

  const visited = new Map<number, FranchiseEntry>();
  visited.set(root.media.id, {
    node: root.media,
    relation: "This title",
    current: true,
    depth: 0,
  });

  // Discovered-but-unexpanded nodes, best candidate first.
  interface Pending {
    entry: FranchiseEntry;
    priority: number;
  }
  const pending: Pending[] = [];
  const enqueue = (edges: typeof root.relations, depth: number) => {
    for (const edge of edges) {
      const node = edge.node;
      if (!node || visited.has(node.id) || !eligible(node.type)) continue;
      const entry: FranchiseEntry = {
        node,
        relation: edge.relationType.replaceAll("_", " "),
        current: false,
        depth,
      };
      visited.set(node.id, entry);
      pending.push({ entry, priority: relationPriority(edge.relationType) });
    }
  };

  enqueue(root.relations, 1);

  let truncated = false;
  let expansions = 0;
  while (pending.length > 0 && expansions < FRANCHISE_MAX_EXPANSIONS) {
    pending.sort(
      (a, b) => a.priority - b.priority || compareFranchiseNodes(a.entry.node, b.entry.node),
    );

    const batch: Pending[] = [];
    while (
      pending.length > 0 &&
      batch.length < FRANCHISE_BATCH_SIZE &&
      expansions + batch.length < FRANCHISE_MAX_EXPANSIONS
    ) {
      const next = pending.shift()!;
      // Depth caps side branches only: main-chain sequel/prequel links keep
      // expanding (long-running chains exceed depth 3 from their first title).
      if (next.entry.depth >= FRANCHISE_MAX_DEPTH && next.priority > 1) {
        truncated = true;
        continue;
      }
      const nodeType = next.entry.node.type;
      if (nodeType !== "ANIME" && nodeType !== "MANGA") continue;
      batch.push(next);
    }
    if (batch.length === 0) break;

    expansions += batch.length;
    const ids = batch.map((item) => item.entry.node.id);
    let expandedById: Map<number, Awaited<ReturnType<typeof getFranchise>>>;
    try {
      const parsed = await readAniList(franchiseBatchResponseSchema, FRANCHISE_BATCH_QUERY, {
        ids,
        page: 1,
        perPage: Math.max(ids.length, 1),
      });
      expandedById = new Map(
        parsed.Page.media.map((media) => [
          media.id,
          { media, relations: compactEdges(media.relations.edges) },
        ]),
      );
    } catch {
      truncated = true;
      break;
    }

    for (const item of batch) {
      const expanded = expandedById.get(item.entry.node.id);
      if (!expanded) continue;
      enqueue(expanded.relations, item.entry.depth + 1);
    }
  }
  if (pending.some((p) => p.entry.depth < FRANCHISE_MAX_DEPTH || p.priority <= 1)) truncated = true;

  return {
    media: root.media,
    entries: [...visited.values()].sort((a, b) => compareFranchiseNodes(a.node, b.node)),
    truncated,
  };
}
