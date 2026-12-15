import { studioHref } from "@/lib/routes";

import type { MediaSort } from "../types/anime";
import type { Route } from "next";

export type StudioSort = "popular" | "score" | "newest" | "oldest";

export interface StudioParams {
  sort: StudioSort;
  page: number;
  all: boolean;
}

export const STUDIO_SORT_TABS: readonly { value: StudioSort; label: string; sort: MediaSort }[] = [
  { value: "popular", label: "Popular", sort: "POPULARITY_DESC" },
  { value: "score", label: "Top rated", sort: "SCORE_DESC" },
  { value: "newest", label: "Newest", sort: "START_DATE_DESC" },
  { value: "oldest", label: "Oldest", sort: "START_DATE" },
];

const SORT_BY_PARAM = new Map<string, StudioSort>(
  STUDIO_SORT_TABS.map(({ value }) => [value, value] as const),
);

function firstString(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseStudioParams(
  searchParams: Record<string, string | string[] | undefined>,
): StudioParams {
  const sortValue = firstString(searchParams["sort"])?.trim().toLowerCase();
  const sort = SORT_BY_PARAM.get(sortValue ?? "") ?? "popular";
  const pageValue = firstString(searchParams["page"]) ?? "";
  const page = /^\d+$/.test(pageValue) ? Math.min(100, Math.max(1, Number(pageValue))) : 1;
  const all = firstString(searchParams["credits"]) === "all";
  return { sort, page, all };
}

export function studioSortToApi(sort: StudioSort): MediaSort {
  return STUDIO_SORT_TABS.find((tab) => tab.value === sort)?.sort ?? "POPULARITY_DESC";
}

export function studioPageHref(
  id: number,
  params: StudioParams,
  name?: string | undefined,
): Route<string> {
  const search = new URLSearchParams();
  if (params.sort !== "popular") search.set("sort", params.sort);
  if (params.page > 1) search.set("page", String(params.page));
  if (params.all) search.set("credits", "all");
  const query = search.toString();
  const base = name === undefined ? `/studio/${id}` : studioHref(id, name);
  return `${base}${query ? `?${query}` : ""}` as Route<string>;
}
