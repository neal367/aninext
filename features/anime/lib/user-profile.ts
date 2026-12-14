import type { MediaListStatus, MediaType } from "../types/anime";
import type { Route } from "next";

export type UserListType = "anime" | "manga";

export type UserListStatusParam =
  | "current"
  | "completed"
  | "planning"
  | "paused"
  | "dropped"
  | "repeating";

export interface UserListParams {
  type: UserListType;
  status: UserListStatusParam;
  page: number;
}

export const USER_LIST_STATUS_TABS = [
  { value: "current", label: { anime: "Watching", manga: "Reading" } },
  { value: "completed", label: { anime: "Completed", manga: "Completed" } },
  { value: "planning", label: { anime: "Planning", manga: "Planning" } },
  { value: "paused", label: { anime: "Paused", manga: "Paused" } },
  { value: "dropped", label: { anime: "Dropped", manga: "Dropped" } },
  { value: "repeating", label: { anime: "Rewatching", manga: "Rereading" } },
] as const satisfies readonly {
  value: UserListStatusParam;
  label: Record<UserListType, string>;
}[];

const STATUS_BY_PARAM = new Map<string, UserListStatusParam>(
  USER_LIST_STATUS_TABS.map(({ value }) => [value, value] as const),
);

function firstString(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseUserListParams(
  searchParams: Record<string, string | string[] | undefined>,
): UserListParams {
  const typeValue = firstString(searchParams["type"])?.trim().toLowerCase();
  const type: UserListType = typeValue === "manga" ? "manga" : "anime";

  const statusValue = firstString(searchParams["status"])?.trim().toLowerCase();
  const status = STATUS_BY_PARAM.get(statusValue ?? "") ?? "current";

  const pageValue = firstString(searchParams["page"]) ?? "";
  const page = /^\d+$/.test(pageValue) ? Math.min(500, Math.max(1, Number(pageValue))) : 1;

  return { type, status, page };
}

/** Defaults stay out of the URL: `/user/name`, `?type=manga`, `?status=completed`. */
export function userListHref(name: string, params: UserListParams): Route<string> {
  const search = new URLSearchParams();
  if (params.type !== "anime") search.set("type", params.type);
  if (params.status !== "current") search.set("status", params.status);
  if (params.page > 1) search.set("page", String(params.page));
  const query = search.toString();
  return `/user/${encodeURIComponent(name)}${query ? `?${query}` : ""}` as Route<string>;
}

export function userListTypeToApi(type: UserListType): MediaType {
  return type === "manga" ? "MANGA" : "ANIME";
}

export function userListStatusToApi(status: UserListStatusParam): MediaListStatus {
  return status.toUpperCase() as MediaListStatus;
}

export function userListStatusLabel(status: UserListStatusParam, type: UserListType): string {
  const tab = USER_LIST_STATUS_TABS.find((entry) => entry.value === status);
  return tab?.label[type] ?? status;
}
