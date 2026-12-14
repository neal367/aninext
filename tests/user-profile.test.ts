import { describe, expect, test } from "bun:test";

import {
  parseUserListParams,
  userListHref,
  userListStatusLabel,
  userListStatusToApi,
  userListTypeToApi,
} from "@/features/anime/lib/user-profile";

describe("user list params", () => {
  test("defaults to the current anime list", () => {
    expect(parseUserListParams({})).toEqual({
      type: "anime",
      status: "current",
      page: 1,
    });
  });

  test("reads manga, status, and page", () => {
    expect(parseUserListParams({ type: "MANGA", status: "COMPLETED", page: "3" })).toEqual({
      type: "manga",
      status: "completed",
      page: 3,
    });
  });

  test("drops invalid values and clamps the page", () => {
    expect(parseUserListParams({ type: "novel", status: "watching", page: "0" })).toEqual({
      type: "anime",
      status: "current",
      page: 1,
    });
    expect(parseUserListParams({ page: "9999" }).page).toBe(500);
    expect(parseUserListParams({ page: "nope" }).page).toBe(1);
  });

  test("keeps defaults out of the URL", () => {
    expect(userListHref("KaizokuOtaku", { type: "anime", status: "current", page: 1 })).toBe(
      "/user/KaizokuOtaku",
    );
    expect(userListHref("KaizokuOtaku", { type: "manga", status: "completed", page: 2 })).toBe(
      "/user/KaizokuOtaku?type=manga&status=completed&page=2",
    );
  });

  test("maps params to AniList values and labels", () => {
    expect(userListTypeToApi("manga")).toBe("MANGA");
    expect(userListStatusToApi("repeating")).toBe("REPEATING");
    expect(userListStatusLabel("current", "anime")).toBe("Watching");
    expect(userListStatusLabel("current", "manga")).toBe("Reading");
    expect(userListStatusLabel("repeating", "manga")).toBe("Rereading");
  });
});
