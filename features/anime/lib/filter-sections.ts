import {
  DECADE_OPTIONS,
  FILTER_ADULT_GENRES,
  FILTER_COUNTRIES,
  FILTER_FORMATS,
  FILTER_SEASONS,
  FILTER_STATUSES,
  LENGTH_OPTIONS,
  MANGA_FILTER_FORMATS,
  MANGA_LENGTH_OPTIONS,
  POPULARITY_MAX_OPTIONS,
  POPULARITY_OPTIONS,
  SCORE_MAX_OPTIONS,
  SCORE_OPTIONS,
  SOURCE_OPTIONS,
  formatFilterValue,
  getYears,
  type FacetFilterKey,
  type FilterState,
} from "./filter-constants";
import { MAX_GENRE_FILTERS } from "./filter-limits";

import type { BrowseCollection, ExternalLinkSourceOption, MediaType } from "../types/anime";

export interface FilterSectionDef {
  key: FacetFilterKey;
  label: string;
  options: readonly { value: string; label: string }[];
  selected: readonly string[];
  scroll?: boolean;
  selectionLimit?: number;
}

const FORMAT_OPTIONS = FILTER_FORMATS.map((value) => ({
  value,
  label: formatFilterValue(value),
}));
const MANGA_FORMAT_OPTIONS = MANGA_FILTER_FORMATS.map((value) => ({
  value,
  label: formatFilterValue(value),
}));
const STATUS_OPTIONS = FILTER_STATUSES.map((value) => ({
  value,
  label: formatFilterValue(value),
}));
const SEASON_OPTIONS = [{ value: "", label: "Any" }, ...FILTER_SEASONS];
const COUNTRY_OPTIONS = [{ value: "", label: "Any" }, ...FILTER_COUNTRIES];

/**
 * Builds the sidebar's section definitions from the parsed filter state.
 *
 * Pure data/view-model construction kept out of the client component so the
 * media-type and collection rules (manga formats, upcoming hiding status,
 * provider options) can be unit tested without rendering React.
 */
export function buildFilterSections({
  genres,
  providers,
  collection,
  mediaType,
  filterState,
}: {
  genres: readonly string[];
  providers: readonly ExternalLinkSourceOption[];
  collection: BrowseCollection;
  mediaType: MediaType;
  filterState: FilterState;
}): { essentials: FilterSectionDef[]; refine: FilterSectionDef[] } {
  const genreOptions = (
    filterState.isAdult
      ? genres
      : genres.filter((genre) => !FILTER_ADULT_GENRES.some((adultGenre) => adultGenre === genre))
  ).map((value) => ({ value, label: value }));
  const years = [
    { value: "", label: "Any" },
    ...getYears().map((value) => ({ value: String(value), label: String(value) })),
  ];
  const formatOptions = mediaType === "MANGA" ? MANGA_FORMAT_OPTIONS : FORMAT_OPTIONS;

  const essentials: FilterSectionDef[] = [
    {
      key: "genre",
      label: "Genre",
      options: genreOptions,
      selected: filterState.genre,
      scroll: true,
      selectionLimit: MAX_GENRE_FILTERS,
    },
    {
      key: "format",
      label: "Format",
      options: formatOptions,
      selected: filterState.format,
    },
    ...(collection !== "upcoming"
      ? [
          {
            key: "status" as const,
            label: "Status",
            options: STATUS_OPTIONS,
            selected: filterState.status,
          },
        ]
      : []),
  ];

  const refine: FilterSectionDef[] = [
    ...(mediaType === "ANIME"
      ? [
          {
            key: "season" as const,
            label: "Season",
            options: SEASON_OPTIONS,
            selected: [filterState.season],
          },
        ]
      : []),
    { key: "year", label: "Year", options: years, selected: [filterState.year], scroll: true },
    { key: "decade", label: "Decade", options: DECADE_OPTIONS, selected: [filterState.decade] },
    { key: "country", label: "Origin", options: COUNTRY_OPTIONS, selected: [filterState.country] },
    {
      key: "score",
      label: "Score at least",
      options: SCORE_OPTIONS,
      selected: [filterState.score],
    },
    {
      key: "scoreMax",
      label: "Score at most",
      options: SCORE_MAX_OPTIONS,
      selected: [filterState.scoreMax],
    },
    {
      key: "popularity",
      label: "Popularity at least",
      options: POPULARITY_OPTIONS,
      selected: [filterState.popularity],
    },
    {
      key: "popularityMax",
      label: "Popularity at most",
      options: POPULARITY_MAX_OPTIONS,
      selected: [filterState.popularityMax],
    },
    {
      key: "length",
      label: mediaType === "MANGA" ? "Length (chapters)" : "Length",
      options: mediaType === "MANGA" ? MANGA_LENGTH_OPTIONS : LENGTH_OPTIONS,
      selected: [filterState.length],
    },
    {
      key: "source",
      label: "Source",
      options: SOURCE_OPTIONS,
      selected: filterState.source,
      scroll: true,
    },
    {
      key: "formatExclude",
      label: "Exclude format",
      options: formatOptions,
      selected: filterState.formatExclude,
    },
    ...(collection !== "upcoming"
      ? [
          {
            key: "statusExclude" as const,
            label: "Exclude status",
            options: STATUS_OPTIONS,
            selected: filterState.statusExclude,
          },
        ]
      : []),
    {
      key: "genreExclude",
      label: "Exclude genre",
      options: genreOptions,
      selected: filterState.genreExclude,
      scroll: true,
      selectionLimit: MAX_GENRE_FILTERS,
    },
    ...(providers.length > 0
      ? [
          {
            key: "provider" as const,
            label: "Licensed by",
            options: [
              { value: "", label: "Any" },
              ...providers.map((provider) => ({
                value: String(provider.id),
                label: provider.site,
              })),
            ],
            selected: [filterState.provider],
            scroll: true,
          },
        ]
      : []),
  ];

  return { essentials, refine };
}

/** Narrows section options/labels to the sidebar's filter-search query. */
export function prepareFilterSections(
  sections: readonly FilterSectionDef[],
  normalizedQuery: string,
): FilterSectionDef[] {
  if (!normalizedQuery) return [...sections];
  const matchesQuery = (label: string) => label.toLowerCase().includes(normalizedQuery);
  const prepared: FilterSectionDef[] = [];
  for (const section of sections) {
    if (matchesQuery(section.label)) {
      prepared.push(section);
      continue;
    }
    const options = section.options.filter(
      (option) => option.value !== "" && matchesQuery(option.label),
    );
    if (options.length > 0) prepared.push({ ...section, options });
  }
  return prepared;
}
