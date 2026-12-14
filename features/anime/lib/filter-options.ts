import {
  FILTER_DECADES,
  FILTER_LENGTHS,
  FILTER_SORTS,
  FILTER_SOURCES,
  MANGA_FILTER_LENGTHS,
} from "./filter-core";

export const compactNumber = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export const SORT_FILTER_OPTIONS = [
  { value: "", label: "Collection default" },
  ...FILTER_SORTS.map(({ value, label }) => ({ value, label })),
];

/** Sorts offered for one media type; chapter/volume sorts are manga-only. */
export function sortOptionsForMediaType(mediaType: "ANIME" | "MANGA") {
  return [
    { value: "", label: "Collection default" },
    ...FILTER_SORTS.filter((sort) => !sort.media || sort.media === mediaType).map(
      ({ value, label }) => ({ value, label }),
    ),
  ];
}

export const SCORE_OPTIONS = [
  { value: "", label: "Any" },
  ...[60, 70, 80, 90].map((value) => ({ value: String(value), label: `${value}+` })),
];

export const POPULARITY_OPTIONS = [
  { value: "", label: "Any" },
  ...[1_000, 10_000, 50_000, 100_000].map((value) => ({
    value: String(value),
    label: `${compactNumber.format(value)}+`,
  })),
];

export const SCORE_MAX_OPTIONS = [
  { value: "", label: "Any" },
  ...[60, 70, 80, 90].map((value) => ({ value: String(value), label: `≤${value}` })),
];

export const POPULARITY_MAX_OPTIONS = [
  { value: "", label: "Any" },
  ...[1_000, 10_000, 50_000, 100_000].map((value) => ({
    value: String(value),
    label: `≤${compactNumber.format(value)}`,
  })),
];

export const TAG_RANK_OPTIONS = [
  { value: "", label: "Any" },
  ...[50, 70, 90].map((value) => ({ value: String(value), label: `${value}+` })),
];

export const LENGTH_OPTIONS = [
  { value: "", label: "Any" },
  ...FILTER_LENGTHS.map(({ value, label }) => ({ value, label })),
];

export const MANGA_LENGTH_OPTIONS = [
  { value: "", label: "Any" },
  ...MANGA_FILTER_LENGTHS.map(({ value, label }) => ({ value, label })),
];

/** Multi-select source options (no "Any" row: empty selection means any). */
export const SOURCE_OPTIONS = FILTER_SOURCES.map(({ value, label }) => ({ value, label }));

export const DECADE_OPTIONS = [
  { value: "", label: "Any" },
  ...FILTER_DECADES.map((value) => ({ value: String(value), label: `${value}s` })),
];
