import { MAX_TAG_CHARS } from "./filter-limits";
import { isGenre } from "./genres";
import {
  parseCountryLanding,
  parseDecadeLanding,
  parseFormatLanding,
  parseSourceLanding,
  parseYearLanding,
} from "./landings";
import { decodeTagParam } from "./tag";

import type { Metadata } from "next";

/**
 * Route vocabulary for the unified `/[facet]/[value]` landing page. Each facet
 * keeps its historical top-level URL; one nested route file serves them all.
 */
export const FACETS = ["genre", "country", "format", "source", "year", "decade", "tag"] as const;

export type Facet = (typeof FACETS)[number];

export function parseFacet(value: string): Facet | null {
  return (FACETS as readonly string[]).includes(value) ? (value as Facet) : null;
}

/** Decode and bound a `/tag/{name}` route segment; null when empty. */
export function parseTagLandingName(param: string): string | null {
  const name = decodeTagParam(param).trim().slice(0, MAX_TAG_CHARS);
  return name || null;
}

export function facetMetadata(facet: Facet, param: string): Metadata | null {
  switch (facet) {
    case "genre": {
      if (!isGenre(param)) return null;
      return {
        title: `${param} anime and manga`,
        description: `The highest-rated ${param.toLowerCase()} anime and manga on AniList.`,
        alternates: { canonical: `/genre/${encodeURIComponent(param)}` },
      };
    }
    case "country": {
      const def = parseCountryLanding(param);
      if (!def) return null;
      return {
        title: `${def.label} anime and manga`,
        description: `The highest-rated anime and manga from ${def.label}.`,
        alternates: { canonical: `/country/${def.param}` },
      };
    }
    case "format": {
      const def = parseFormatLanding(param);
      if (!def) return null;
      return {
        title: `${def.label} anime and manga`,
        description: `The highest-rated ${def.label.toLowerCase()} anime and manga on AniList.`,
        alternates: { canonical: `/format/${def.param}` },
      };
    }
    case "source": {
      const def = parseSourceLanding(param);
      if (!def) return null;
      return {
        title: `${def.label} anime and manga`,
        description: `The highest-rated anime and manga originally from ${def.label.toLowerCase()} sources.`,
        alternates: { canonical: `/source/${def.param}` },
      };
    }
    case "year": {
      const year = parseYearLanding(param);
      if (year === null) return null;
      return {
        title: `${year} anime and manga`,
        description: `The highest-rated anime and manga that started in ${year}.`,
        alternates: { canonical: `/year/${year}` },
      };
    }
    case "decade": {
      const decade = parseDecadeLanding(param);
      if (decade === null) return null;
      return {
        title: `${decade}s anime and manga`,
        description: `The highest-rated anime and manga that started in the ${decade}s.`,
        alternates: { canonical: `/decade/${decade}` },
      };
    }
    case "tag": {
      const name = parseTagLandingName(param);
      if (!name) return null;
      return {
        title: `${name} anime`,
        description: `Anime tagged ${name}, ranked by what is trending now.`,
        alternates: { canonical: `/tag/${encodeURIComponent(name)}` },
      };
    }
  }
}
