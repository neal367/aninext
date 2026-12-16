import { describe, expect, test } from "bun:test";

import {
  airingDayResponseSchema,
  airingWeekCountsBatchResponseSchema,
  animeCalendarResponseSchema,
  browseResponseSchema,
  browseVocabularyResponseSchema,
  parseAniList,
  popularCharactersResponseSchema,
} from "@/features/anime/lib/anime-schemas";

import { fixtureResponse, operationNameFromQuery } from "../scripts/fake-anilist";

const ASSET_BASE = "http://127.0.0.1:4321";

describe("fake AniList fixtures", () => {
  test("extracts named GraphQL operations", () => {
    expect(
      operationNameFromQuery("query BrowseCollection($page: Int) { Page { media { id } } }"),
    ).toBe("BrowseCollection");
    expect(operationNameFromQuery("fragment X on Page { media { id } }")).toBeNull();
  });

  test("browse collections parse with 25 unique cards and page two", () => {
    const first = parseAniList(
      browseResponseSchema,
      fixtureResponse("BrowseCollection", { page: 1, perPage: 25, type: "ANIME" }, ASSET_BASE),
    );
    const second = parseAniList(
      browseResponseSchema,
      fixtureResponse("BrowseCollection", { page: 2, perPage: 25, type: "ANIME" }, ASSET_BASE),
    );
    expect(first.Page.media).toHaveLength(25);
    expect(first.Page.pageInfo).toEqual({ total: 50, hasNextPage: true });
    expect(first.Page.media[0]?.coverImage.extraLarge).toBe(
      "http://127.0.0.1:4321/icon?cover=1001",
    );
    expect(second.Page.pageInfo.hasNextPage).toBe(false);
    expect(second.Page.media[0]?.id).not.toBe(first.Page.media[0]?.id);
  });

  test("popular characters, vocabulary and calendar fixtures parse", () => {
    const people = parseAniList(
      popularCharactersResponseSchema,
      fixtureResponse("PopularCharacters", { page: 1 }, ASSET_BASE),
    );
    expect(people.Page.characters).toHaveLength(50);
    expect(people.Page.characters[0]?.image.large).toContain("/character/large/");

    expect(
      parseAniList(
        browseVocabularyResponseSchema,
        fixtureResponse("BrowseVocabulary", {}, ASSET_BASE),
      ).ExternalLinkSourceCollection,
    ).toHaveLength(1);

    const calendar = parseAniList(
      animeCalendarResponseSchema,
      fixtureResponse("AnimeCalendar", { id: 21 }, ASSET_BASE),
    );
    expect(calendar.Media?.airingSchedule.nodes).toHaveLength(2);
  });

  test("airing week counts and the selected day parse", () => {
    const start = 1_800_000_000;
    const week = parseAniList(
      airingWeekCountsBatchResponseSchema,
      fixtureResponse("AiringWeekCounts", { start, end: start + 9 * 86_400 }, ASSET_BASE),
    );
    expect(week.p0.airingSchedules).toHaveLength(7);
    expect(week.p0.pageInfo.hasNextPage).toBe(false);

    const day = parseAniList(
      airingDayResponseSchema,
      fixtureResponse("AiringDay", { start, end: start + 86_400 }, ASSET_BASE),
    );
    expect(day.Page.airingSchedules).toHaveLength(1);
    expect(day.Page.airingSchedules[0]?.media?.id).toBe(900);
  });

  test("unsupported operations stay unsupported", () => {
    expect(fixtureResponse("HomeFeed", {}, ASSET_BASE)).toBeUndefined();
  });
});
