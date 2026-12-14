import { describe, expect, test } from "bun:test";

import {
  parseUserListParams,
  userListHref,
  userListSortToApi,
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
      sort: "updated",
    });
  });

  test("reads manga, status, page, and sort", () => {
    expect(
      parseUserListParams({ type: "MANGA", status: "COMPLETED", page: "3", sort: "score" }),
    ).toEqual({
      type: "manga",
      status: "completed",
      page: 3,
      sort: "score",
    });
    expect(parseUserListParams({ sort: "bogus" }).sort).toBe("updated");
    expect(userListSortToApi("score")).toBe("SCORE_DESC");
    expect(userListSortToApi("title")).toBe("MEDIA_TITLE_ROMAJI");
    expect(userListSortToApi("updated")).toBe("UPDATED_TIME_DESC");
  });

  test("drops invalid values and clamps the page", () => {
    expect(parseUserListParams({ type: "novel", status: "watching", page: "0" })).toEqual({
      type: "anime",
      status: "current",
      page: 1,
      sort: "updated",
    });
    expect(parseUserListParams({ page: "9999" }).page).toBe(500);
    expect(parseUserListParams({ page: "nope" }).page).toBe(1);
  });

  test("keeps defaults out of the URL", () => {
    expect(
      userListHref("KaizokuOtaku", { type: "anime", status: "current", page: 1, sort: "updated" }),
    ).toBe("/user/KaizokuOtaku");
    expect(
      userListHref("KaizokuOtaku", { type: "manga", status: "completed", page: 2, sort: "score" }),
    ).toBe("/user/KaizokuOtaku?type=manga&status=completed&sort=score&page=2");
  });

  test("maps params to AniList values and labels", () => {
    expect(userListTypeToApi("manga")).toBe("MANGA");
    expect(userListStatusToApi("repeating")).toBe("REPEATING");
    expect(userListStatusLabel("current", "anime")).toBe("Watching");
    expect(userListStatusLabel("current", "manga")).toBe("Reading");
    expect(userListStatusLabel("repeating", "manga")).toBe("Rereading");
  });
});
