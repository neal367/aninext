import { describe, expect, test } from "bun:test";

import { ANIME_CACHE } from "@/features/anime/anime-cache";

/**
 * Cache tags are an invalidation contract, not an implementation detail.
 * Pinning the exact strings here means a refactor that re-spells them is caught
 * as the contract change it is.
 */
describe("ANIME_CACHE", () => {
  test("global tags stay stable", () => {
    expect(ANIME_CACHE.all).toBe("anime");
    expect(ANIME_CACHE.homeFeed).toBe("anime:home:feed");
    expect(ANIME_CACHE.tags).toBe("anime:tags");
    expect(ANIME_CACHE.externalSources).toBe("anime:external-sources");
    expect(ANIME_CACHE.search).toBe("anime:search");
  });

  test("browse tags key the collection and the filter hash", () => {
    expect(ANIME_CACHE.browse("trending")).toBe("anime:browse:trending");
    expect(ANIME_CACHE.browseCollection("trending", "genre=Action")).toBe(
      "anime:browse:trending:genre=Action",
    );
  });

  test("detail tags keep their per-id shape", () => {
    expect(ANIME_CACHE.detail(21)).toBe("anime:detail:21");
    expect(ANIME_CACHE.characters(21)).toBe("anime:characters:21");
    expect(ANIME_CACHE.staff(21)).toBe("anime:staff:21");
    expect(ANIME_CACHE.staffProfile(21)).toBe("anime:staff:profile:21");
    expect(ANIME_CACHE.characterProfile(21)).toBe("anime:character:21");
    expect(ANIME_CACHE.studioProfile(21)).toBe("anime:studio:21");
    expect(ANIME_CACHE.subSection(21, "relations")).toBe("anime:sub:21:relations");
    expect(ANIME_CACHE.subSection(21, "tags")).toBe("anime:sub:21:tags");
    expect(ANIME_CACHE.subSection(21, "stats")).toBe("anime:sub:21:stats");
    expect(ANIME_CACHE.subSection(21, "reviews")).toBe("anime:sub:21:reviews");
    expect(ANIME_CACHE.reviewsIndex(2)).toBe("anime:reviews:index:2");
    expect(ANIME_CACHE.review(4159)).toBe("anime:review:4159");
    expect(ANIME_CACHE.mediaReviews(21, 2, "newest")).toBe("anime:reviews:media:21:newest:2");
    expect(ANIME_CACHE.activityFeed("global", "all", 2)).toBe("anime:activity:global:all:2");
    expect(ANIME_CACHE.activityFeed("user-7", "list", 1)).toBe("anime:activity:user-7:list:1");
    expect(ANIME_CACHE.threads("viewed", 3)).toBe("anime:threads:viewed:3");
    expect(ANIME_CACHE.thread(4446)).toBe("anime:thread:4446");
    expect(ANIME_CACHE.threadComments(4446, 2)).toBe("anime:thread:4446:comments:2");
    expect(ANIME_CACHE.mediaCast(21, 3)).toBe("anime:cast:21:3");
    expect(ANIME_CACHE.mediaEpisodes(21)).toBe("anime:episodes:21");
    expect(ANIME_CACHE.rankings("FALL", 2026)).toBe("anime:rankings:FALL:2026");
    expect(ANIME_CACHE.rankings("FALL", 2026, "MANGA")).toBe("anime:rankings:manga:FALL:2026");
    expect(ANIME_CACHE.yearLanding(1998)).toBe("anime:year:1998");
    expect(ANIME_CACHE.decadeLanding(1990)).toBe("anime:decade:1990");
    expect(ANIME_CACHE.birthdays).toBe("anime:birthdays");
    expect(ANIME_CACHE.franchise(21)).toBe("anime:franchise:21");
  });

  test("manga browse tags are namespaced away from anime", () => {
    expect(ANIME_CACHE.browse("trending", "MANGA")).toBe("anime:browse:manga:trending");
    expect(ANIME_CACHE.browseCollection("newest", "x=1", "MANGA")).toBe(
      "anime:browse:manga:newest:x=1",
    );
    expect(ANIME_CACHE.browse("trending")).toBe("anime:browse:trending");
  });

  test("genre landing tags are lowercased", () => {
    expect(ANIME_CACHE.genre("Sci-Fi")).toBe("anime:genre:sci-fi");
    expect(ANIME_CACHE.country("JP")).toBe("anime:country:jp");
    expect(ANIME_CACHE.formatLanding("TV_SHORT")).toBe("anime:format:tv_short");
    expect(ANIME_CACHE.sourceLanding("LIGHT_NOVEL")).toBe("anime:source:light_novel");
    expect(ANIME_CACHE.recommendations(null, 2)).toBe("anime:recommendations:top:2");
    expect(ANIME_CACHE.recommendations(21, 1)).toBe("anime:recommendations:21:1");
  });

  test("popular people tags separate character and staff pages", () => {
    expect(ANIME_CACHE.popularPeople("characters", 1)).toBe("anime:people:popular:characters:1");
    expect(ANIME_CACHE.popularPeople("staff", 2)).toBe("anime:people:popular:staff:2");
  });

  test("advanced search tags stay under the root search tag", () => {
    expect(ANIME_CACHE.searchQuery("anime:attack:1")).toBe("anime:search:anime:attack:1");
  });

  test("studio media tags include sort, page, and credits mode", () => {
    expect(ANIME_CACHE.studioMedia(14, "score", 2, true)).toBe("anime:studio:14:media:score:2:all");
    expect(ANIME_CACHE.studioMedia(14, "popular", 1, false)).toBe(
      "anime:studio:14:media:popular:1:main",
    );
  });

  test("user tags lowercase the lookup and separate list pages", () => {
    expect(ANIME_CACHE.user("KaizokuOtaku")).toBe("anime:user:kaizokuotaku");
    expect(ANIME_CACHE.userInsights("KaizokuOtaku")).toBe("anime:user:kaizokuotaku:insights");
    expect(ANIME_CACHE.userList("KaizokuOtaku", "ANIME", "CURRENT", 2)).toBe(
      "anime:user:kaizokuotaku:list:ANIME:CURRENT:2",
    );
    expect(ANIME_CACHE.userStats("KaizokuOtaku")).toBe("anime:user:kaizokuotaku:stats");
    expect(ANIME_CACHE.userCustomLists("KaizokuOtaku", "MANGA")).toBe(
      "anime:user:kaizokuotaku:custom:MANGA",
    );
    expect(ANIME_CACHE.userFavouritesPage("KaizokuOtaku", 3)).toBe(
      "anime:user:kaizokuotaku:favourites:3",
    );
  });

  test("airing tags preserve the week contract", () => {
    expect(ANIME_CACHE.airingWeekItems(1_700_000_000)).toBe(
      "anime:airing:day:week:1700000000:1700000000",
    );
    expect(ANIME_CACHE.airingDayItems(1_700_000_000)).toBe("anime:airing:day:full:1700000000");
    expect(ANIME_CACHE.airingWeek("2026-12-08", 420)).toBe("anime:airing:day:week:2026-12-08:420");
  });
});
