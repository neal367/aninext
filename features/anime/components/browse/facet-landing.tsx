import { GenreLandingSection } from "./genre-landing";
import {
  CountryLandingSection,
  DecadeLandingSection,
  FormatLandingSection,
  SourceLandingSection,
  YearLandingSection,
} from "./media-landing";
import { TagLandingSection } from "./tag-landing";

import type { Facet } from "@/features/anime/lib/facets";

/** Body for the unified `/[facet]/[value]` landing route. */
export function FacetLandingSection({ facet, param }: { facet: Facet; param: string }) {
  switch (facet) {
    case "genre":
      return <GenreLandingSection genre={param} />;
    case "country":
      return <CountryLandingSection param={param} />;
    case "format":
      return <FormatLandingSection param={param} />;
    case "source":
      return <SourceLandingSection param={param} />;
    case "year":
      return <YearLandingSection param={param} />;
    case "decade":
      return <DecadeLandingSection param={param} />;
    case "tag":
      return <TagLandingSection param={param} />;
  }
}
