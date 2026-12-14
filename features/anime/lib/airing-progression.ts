import type { AiringProgressionPoint } from "../types/anime";

/**
 * AniList returns one score point per half-episode, so a long-running series
 * ships well over a thousand points. The stats panel only draws a line, so
 * the points are thinned evenly (first and last always kept) before they
 * enter the cache entry and the RSC payload.
 */
export const MAX_PROGRESSION_POINTS = 120;

export function downsampleProgression(
  points: readonly AiringProgressionPoint[],
  maxPoints: number = MAX_PROGRESSION_POINTS,
): AiringProgressionPoint[] {
  if (points.length <= maxPoints || maxPoints < 2) return [...points];
  const stride = (points.length - 1) / (maxPoints - 1);
  const sampled: AiringProgressionPoint[] = [];
  for (let i = 0; i < maxPoints; i++) {
    const point = points[Math.round(i * stride)];
    if (point) sampled.push(point);
  }
  return sampled;
}
