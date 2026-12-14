import {
  FILTER_COUNTRIES,
  FILTER_DECADES,
  FILTER_FORMATS,
  FILTER_SOURCES,
  MANGA_FILTER_FORMATS,
  isValidFilterYear,
} from "./filter-core";
import { formatCountry, formatFormat, formatSource } from "./labels";

import type { MediaCountry, MediaFormat, MediaSource } from "../types/anime";

export interface LandingDef<T> {
  /** Canonical (AniList-cased) value. */
  value: T;
  /** URL segment (lowercase, readable). */
  param: string;
  label: string;
}

const byParam = <T extends string>(defs: readonly LandingDef<T>[]) => {
  const map = new Map(defs.map((def) => [def.param, def] as const));
  return (param: string | null | undefined): LandingDef<T> | null =>
    param ? (map.get(param.trim().toLowerCase()) ?? null) : null;
};

export const COUNTRY_LANDINGS: readonly LandingDef<MediaCountry>[] = FILTER_COUNTRIES.map(
  ({ value, label }) => ({ value, param: value.toLowerCase(), label }),
);

export const FORMAT_LANDINGS: readonly LandingDef<MediaFormat>[] = [
  ...FILTER_FORMATS,
  ...MANGA_FILTER_FORMATS,
].map((value) => ({ value, param: value.toLowerCase(), label: formatFormat(value) }));

export const SOURCE_LANDINGS: readonly LandingDef<MediaSource>[] = FILTER_SOURCES.map(
  ({ value }) => ({ value, param: value.toLowerCase(), label: formatSource(value) }),
);

export const parseCountryLanding = byParam(COUNTRY_LANDINGS);
export const parseFormatLanding = byParam(FORMAT_LANDINGS);
export const parseSourceLanding = byParam(SOURCE_LANDINGS);

export function countryLandingLabel(code: MediaCountry): string {
  return formatCountry(code);
}

/** `/year/[year]` accepts any well-formed filter year (1900–2100). */
export function parseYearLanding(param: string | null | undefined): number | null {
  if (!param || !isValidFilterYear(param.trim())) return null;
  return Number(param.trim());
}

/** `/decade/[decade]` accepts the browse decade vocabulary (1980s–2020s). */
export function parseDecadeLanding(param: string | null | undefined): number | null {
  if (!param) return null;
  const value = Number(param.trim());
  return (FILTER_DECADES as readonly number[]).includes(value) ? value : null;
}
