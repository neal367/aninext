import type {
  FuzzyDate,
  Media,
  MediaFormat,
  MediaStatus,
  MediaType,
  RelationEdge,
} from "../types/anime";

/** The subset of a media entry needed by the franchise timeline. */
type FranchiseNode = Pick<Media, "id" | "title" | "coverImage"> & {
  bannerImage?: string | undefined;
  format?: MediaFormat | undefined;
  seasonYear?: number | undefined;
  episodes?: number | undefined;
  chapters?: number | undefined;
  volumes?: number | undefined;
  status?: MediaStatus | undefined;
  averageScore?: number | undefined;
  startDate?: FuzzyDate | undefined;
  type?: string | undefined;
};

export interface FranchiseEntry {
  node: FranchiseNode;
  relation: string;
  current: boolean;
  /** BFS distance from the seed title (0 for the seed itself). */
  depth: number;
}

/** Release-order comparator shared by the timeline sort and BFS frontier priority. */
export function compareFranchiseNodes(a: FranchiseNode, b: FranchiseNode): number {
  return dateKey(a) - dateKey(b);
}

function dateKey(node: FranchiseNode): number {
  const year = node.startDate?.year ?? node.seasonYear ?? 9999;
  const month = node.startDate?.month ?? 12;
  const day = node.startDate?.day ?? 31;
  return year * 10_000 + month * 100 + day;
}

/**
 * Chronological release order for the current title and its same-type
 * relations. The current title is always included and wins a duplicate id.
 */
export function buildFranchiseEntries(
  media: Media,
  relations: RelationEdge[],
  mediaType: MediaType = media.type ?? "ANIME",
  includeAllTypes = false,
): FranchiseEntry[] {
  const entries: FranchiseEntry[] = [];

  for (const edge of relations) {
    const node = edge.node;
    if (!node || node.id === media.id) continue;
    if (!includeAllTypes && node.type !== mediaType) continue;
    entries.push({
      node,
      relation: edge.relationType.replaceAll("_", " "),
      current: false,
      depth: 1,
    });
  }

  // Added last so the current title wins the Map dedupe for its own id.
  entries.push({ node: media, relation: "This title", current: true, depth: 0 });

  const unique = [...new Map(entries.map((entry) => [entry.node.id, entry])).values()];
  return unique.sort((a, b) => dateKey(a.node) - dateKey(b.node));
}
