import { describe, expect, test } from "bun:test";

import {
  airingCalendarBatchResponseSchema,
  airingDayBatchResponseSchema,
  airingDayPairBatchResponseSchema,
  airingWeekCountsBatchResponseSchema,
  animePageBatchResponseSchema,
  advancedMediaSearchResponseSchema,
  advancedPeopleSearchResponseSchema,
  advancedStudioSearchResponseSchema,
  advancedUserSearchResponseSchema,
  animeCalendarResponseSchema,
  birthdaysResponseSchema,
  browseResponseSchema,
  characterProfileResponseSchema,
  externalLinkSourcesResponseSchema,
  franchiseBatchResponseSchema,
  franchiseResponseSchema,
  genreLandingResponseSchema,
  globalSearchResponseSchema,
  mangaPageBatchResponseSchema,
  mediaListCollectionBatchResponseSchema,
  mediaListCollectionResponseSchema,
  mediaSchema,
  parseAniList,
  popularCharactersResponseSchema,
  popularStaffResponseSchema,
  popularStudiosResponseSchema,
  reviewResponseSchema,
  reviewsIndexResponseSchema,
  seasonRankingsResponseSchema,
  sitemapBucketsResponseSchema,
  sitemapIdsResponseSchema,
  staffProfileResponseSchema,
  studioProfileResponseSchema,
  tagCollectionResponseSchema,
  userFavouritesPageResponseSchema,
  userIdResponseSchema,
  userListBundleResponseSchema,
  userProfileResponseSchema,
  userStatsInsightsResponseSchema,
  activityFeedResponseSchema,
  recommendationsResponseSchema,
  browseByCharacterResponseSchema,
  browseByStudioResponseSchema,
  browseVocabularyResponseSchema,
  mediaCastResponseSchema,
  mediaEpisodesResponseSchema,
  mediaReviewsResponseSchema,
  threadDetailResponseSchema,
  threadsResponseSchema,
} from "@/features/anime/lib/anime-schemas";
import { AniListError } from "@/lib/anilist-errors";

const media = {
  id: 21,
  title: { romaji: "ONE PIECE", english: "ONE PIECE" },
  coverImage: { large: "https://s4.anilist.co/cover.jpg" },
  genres: ["Action", "Adventure"],
  format: "TV",
  status: "RELEASING",
  season: "FALL",
};

describe("AniList schemas", () => {
  test("normalizes nullable GraphQL fields into the domain shape", () => {
    const parsed = parseAniList(mediaSchema, {
      ...media,
      title: null,
      coverImage: null,
      genres: null,
      format: "UNKNOWN_FORMAT",
      status: null,
      season: null,
      studios: null,
      weightedScore: 88,
      isLicensed: true,
      idMal: 21,
    });

    expect(parsed.weightedScore).toBe(88);
    expect(parsed.isLicensed).toBe(true);
    expect(parsed.idMal).toBe(21);
    expect(parsed.title).toEqual({});
    expect(parsed.coverImage).toEqual({});
    expect(parsed.genres).toEqual([]);
    expect(parsed.format).toBeUndefined();
    expect(parsed.status).toBeUndefined();
    expect(parsed.season).toBeUndefined();
    expect(parsed.studios).toBeUndefined();
  });

  test("parses the episodes subpage payload including streaming links", () => {
    const parsed = parseAniList(mediaEpisodesResponseSchema, {
      Media: {
        id: 21,
        title: { romaji: "ONE PIECE" },
        coverImage: { medium: "https://example.com/cover.jpg" },
        episodes: 1100,
        streamingEpisodes: [],
        externalLinks: [
          {
            url: "https://www.crunchyroll.com/one-piece",
            site: "Crunchyroll",
            type: "STREAMING",
          },
        ],
        airingSchedule: { nodes: [] },
      },
    });

    expect(parsed.Media?.externalLinks?.[0]?.site).toBe("Crunchyroll");
    expect(parsed.Media?.externalLinks?.[0]?.type).toBe("STREAMING");
    expect(parsed.Media?.airingSchedule.nodes).toEqual([]);
  });

  test("parses a browse page with page info", () => {
    const parsed = parseAniList(browseResponseSchema, {
      Page: {
        pageInfo: { total: 1, hasNextPage: false },
        media: [media, null],
      },
    });

    expect(parsed.Page.pageInfo).toEqual({ total: 1, hasNextPage: false });
    expect(parsed.Page.media).toHaveLength(2);
    expect(parsed.Page.media[0]?.title.romaji).toBe("ONE PIECE");
    expect(parsed.Page.media[1]).toBeNull();
  });

  test("rejects a malformed boundary payload as a typed source error", () => {
    expect(() => parseAniList(browseResponseSchema, {})).toThrow(AniListError);
  });

  test("parses staff, character and studio profiles", () => {
    const entityMedia = {
      id: 16498,
      type: "ANIME",
      title: { romaji: "Shingeki no Kyojin", english: "Attack on Titan" },
      coverImage: { medium: "https://example.com/cover.jpg" },
      format: "TV",
      seasonYear: 2013,
      averageScore: 85,
    };

    const staff = parseAniList(staffProfileResponseSchema, {
      Staff: {
        id: 95672,
        name: { full: "Yuuki Kaji", native: "梶裕貴" },
        image: { large: "https://example.com/staff.jpg" },
        language: "Japanese",
        primaryOccupations: ["Voice Actor"],
        dateOfBirth: { year: 1985, month: 9, day: 3 },
        yearsActive: [2004],
        favourites: 1000,
        staffMedia: {
          edges: [{ staffRole: "Theme Song Performance", node: entityMedia }],
        },
        characterMedia: {
          edges: [
            {
              characters: [
                {
                  id: 40882,
                  name: { full: "Eren Yeager" },
                  image: { medium: "c.jpg", large: "cl.jpg" },
                },
              ],
              node: entityMedia,
            },
          ],
        },
      },
    });

    expect(staff.Staff?.name.full).toBe("Yuuki Kaji");
    expect(staff.Staff?.language).toBe("Japanese");
    expect(staff.Staff?.staffMedia.edges[0]?.staffRole).toBe("Theme Song Performance");
    expect(staff.Staff?.characterMedia.edges[0]?.characters[0]?.name.full).toBe("Eren Yeager");
    expect(staff.Staff?.characterMedia.edges[0]?.characters[0]?.image?.large).toBe("cl.jpg");

    const character = parseAniList(characterProfileResponseSchema, {
      Character: {
        id: 40882,
        name: {
          full: "Eren Yeager",
          native: "エレン",
          alternative: ["Eren Jaeger"],
        },
        image: { large: "https://example.com/character.jpg" },
        gender: "Male",
        dateOfBirth: { year: 835, month: 3, day: 30 },
        age: "19",
        bloodType: "A",
        favourites: 1000,
        media: {
          edges: [
            {
              characterRole: "MAIN",
              voiceActors: [{ id: 95672, name: { full: "Yuuki Kaji" } }],
              voiceActorsEnglish: [{ id: 95003, name: { full: "Bryce Papenbrook" } }],
              node: entityMedia,
            },
          ],
        },
      },
    });

    expect(character.Character?.age).toBe("19");
    expect(character.Character?.media.edges[0]?.voiceActors[0]?.name.full).toBe("Yuuki Kaji");
    expect(character.Character?.media.edges[0]?.voiceActorsEnglish[0]?.name.full).toBe(
      "Bryce Papenbrook",
    );

    const studio = parseAniList(studioProfileResponseSchema, {
      Studio: {
        id: 858,
        name: "WIT STUDIO",
        isAnimationStudio: true,
        favourites: 100,
        media: {
          pageInfo: { total: 1, hasNextPage: false },
          edges: [{ isMainStudio: true, node: entityMedia }],
        },
      },
    });

    expect(studio.Studio?.media.edges[0]?.isMainStudio).toBe(true);
  });

  test("parses external link sources, dropping null rows", () => {
    const parsed = parseAniList(externalLinkSourcesResponseSchema, {
      ExternalLinkSourceCollection: [
        { id: 5, site: "Crunchyroll", type: "STREAMING" },
        { id: 4, site: "Agency Profile", type: "INFO" },
        null,
      ],
    });
    expect(parsed.ExternalLinkSourceCollection).toHaveLength(2);
    expect(parsed.ExternalLinkSourceCollection[0]?.site).toBe("Crunchyroll");
  });

  test("parses the tag vocabulary and global search groups", () => {
    const tags = parseAniList(tagCollectionResponseSchema, {
      MediaTagCollection: [{ name: "Isekai", category: "Theme-Fantasy", isAdult: false }, null],
    });
    expect(tags.MediaTagCollection).toHaveLength(1);
    expect(tags.MediaTagCollection[0]?.name).toBe("Isekai");

    const search = parseAniList(globalSearchResponseSchema, {
      anime: { media: [media] },
      manga: { media: [{ ...media, id: 30013, type: "MANGA", format: "MANGA" }] },
      characters: {
        characters: [
          { id: 1, name: { full: "Eren Yeager" }, image: { medium: "https://example.com/a.jpg" } },
        ],
      },
      staff: {
        staff: [{ id: 2, name: { full: "Yuuki Kaji" }, image: null }],
      },
      studios: {
        studios: [{ id: 3, name: "WIT STUDIO", isAnimationStudio: true, favourites: 10 }],
      },
      users: {
        users: [
          {
            id: 7,
            name: "KaizokuOtaku",
            avatar: { medium: "a.jpg" },
            statistics: {
              anime: { count: 42, minutesWatched: 6000 },
              manga: { count: 3, chaptersRead: 120 },
            },
          },
          null,
        ],
      },
    });

    expect(search.anime.media).toHaveLength(1);
    expect(search.manga.media[0]?.type).toBe("MANGA");
    expect(search.characters.characters[0]?.name.full).toBe("Eren Yeager");
    expect(search.staff.staff[0]?.image).toEqual({});
    expect(search.studios.studios[0]?.name).toBe("WIT STUDIO");
    expect(search.users.users).toHaveLength(1);
    expect(search.users.users[0]?.animeCount).toBe(42);
    expect(search.users.users[0]?.minutesWatched).toBe(6000);
    expect(search.users.users[0]?.chaptersRead).toBe(120);
  });

  test("parses popular studios and advanced user search pages", () => {
    const studios = parseAniList(popularStudiosResponseSchema, {
      Page: {
        pageInfo: { total: 2, hasNextPage: false },
        studios: [{ id: 858, name: "WIT STUDIO", isAnimationStudio: true, favourites: 5000 }, null],
      },
    });
    expect(studios.Page.studios).toHaveLength(1);
    expect(studios.Page.studios[0]?.name).toBe("WIT STUDIO");

    const users = parseAniList(advancedUserSearchResponseSchema, {
      Page: {
        pageInfo: { total: 1, hasNextPage: false },
        users: [{ id: 7, name: "KaizokuOtaku", avatar: null, statistics: null }],
      },
    });
    expect(users.Page.users[0]?.avatar).toEqual({});
    expect(users.Page.users[0]?.animeCount).toBeUndefined();
  });

  test("parses synonyms, trends, and birthdays", () => {
    const parsed = parseAniList(mediaSchema, {
      ...media,
      synonyms: ["AoT"],
      trends: { nodes: [{ date: 1_700_000_000, trending: 10, averageScore: 85, popularity: 100 }] },
    });
    expect(parsed.synonyms).toEqual(["AoT"]);
    expect(parsed.trends?.[0]?.trending).toBe(10);

    const birthdays = parseAniList(birthdaysResponseSchema, {
      characters: {
        characters: [
          { id: 1, name: { full: "Eren Yeager" }, image: { medium: "https://example.com/a.jpg" } },
        ],
      },
      staff: {
        staff: [{ id: 2, name: { full: "Yuuki Kaji" }, image: null }],
      },
    });
    expect(birthdays.characters.characters).toHaveLength(1);
    expect(birthdays.staff.staff[0]?.image).toEqual({});
  });

  test("parses review index, full review, and season rankings", () => {
    const reviewPayload = {
      id: 4159,
      summary: "Great",
      body: "# Full review",
      rating: 10,
      ratingAmount: 20,
      score: 92,
      createdAt: 1_700_000_000,
      siteUrl: "https://anilist.co/review/4159",
      user: { name: "Reviewer", avatar: null },
      media: {
        id: 16498,
        title: { romaji: "Shingeki no Kyojin", english: "Attack on Titan" },
        coverImage: { medium: "https://example.com/cover.jpg" },
      },
    };

    const index = parseAniList(reviewsIndexResponseSchema, {
      Page: {
        pageInfo: { total: 1, hasNextPage: false },
        reviews: [reviewPayload],
      },
    });
    expect(index.Page.reviews[0]?.media?.id).toBe(16498);

    const full = parseAniList(reviewResponseSchema, {
      Page: { reviews: [reviewPayload] },
    });
    expect(full.Page.reviews[0]?.body).toBe("# Full review");

    const rankings = parseAniList(seasonRankingsResponseSchema, {
      rated: { media: [media] },
      popular: { media: [media] },
      upcoming: { media: [media] },
    });
    expect(rankings.rated.media[0]?.id).toBe(21);
    expect(rankings.upcoming.media).toHaveLength(1);
  });

  test("normalizes nullable person, edge, review-user, and list-entry fields", () => {
    const staff = parseAniList(staffProfileResponseSchema, {
      Staff: {
        id: 1,
        name: { full: null },
        image: null,
        staffMedia: {
          edges: [
            { staffRole: null, node: null },
            { staffRole: "Director", node: media },
          ],
        },
        characterMedia: {
          edges: [
            {
              characters: [{ id: 2, name: { full: null }, image: null }],
              node: media,
            },
            { characters: null, node: null },
          ],
        },
      },
    });
    expect(staff.Staff?.name.full).toBe("Unknown");
    expect(staff.Staff?.image).toEqual({});
    expect(staff.Staff?.staffMedia.edges).toHaveLength(1);
    expect(staff.Staff?.characterMedia.edges).toHaveLength(1);
    expect(staff.Staff?.characterMedia.edges[0]?.characters[0]?.name.full).toBe("Unknown");

    const character = parseAniList(characterProfileResponseSchema, {
      Character: {
        id: 1,
        name: { full: null, alternative: null },
        image: null,
        media: {
          edges: [
            { characterRole: null, node: null, voiceActors: null, voiceActorsEnglish: null },
            {
              characterRole: null,
              voiceActors: [{ id: 2, name: { full: null } }],
              voiceActorsEnglish: [],
              node: media,
            },
          ],
        },
      },
    });
    expect(character.Character?.name.full).toBe("Unknown");
    expect(character.Character?.media.edges).toHaveLength(1);
    expect(character.Character?.media.edges[0]?.characterRole).toBe("");
    expect(character.Character?.media.edges[0]?.voiceActors[0]?.name.full).toBe("Unknown");

    const reviews = parseAniList(reviewsIndexResponseSchema, {
      Page: { pageInfo: { total: 1, hasNextPage: false }, reviews: [{ id: 9, user: null }] },
    });
    expect(reviews.Page.reviews[0]?.user.name).toBe("Unknown");

    const lists = parseAniList(mediaListCollectionResponseSchema, {
      MediaListCollection: {
        lists: [
          {
            name: "Watching",
            isCustomList: false,
            entries: [
              {
                id: 1,
                status: null,
                progress: null,
                media: { id: 21, title: { romaji: "One Piece" }, coverImage: {} },
              },
            ],
          },
        ],
      },
    });
    expect(lists.MediaListCollection?.lists[0]?.entries[0]?.status).toBe("CURRENT");
    expect(lists.MediaListCollection?.lists[0]?.entries[0]?.progress).toBe(0);
  });

  test("parses popular people pages", () => {
    const person = {
      id: 1,
      name: { full: "Luffy Monkey", native: "モンキー・D・ルフィ" },
      image: { large: "l.jpg", medium: "l-s.jpg" },
      favourites: 1234,
    };
    const characters = parseAniList(popularCharactersResponseSchema, {
      Page: { pageInfo: { total: 1, hasNextPage: false }, characters: [person, null] },
    });
    const staff = parseAniList(popularStaffResponseSchema, {
      Page: { pageInfo: { total: 1, hasNextPage: false }, staff: [{ ...person, id: 2 }] },
    });

    expect(characters.Page.characters[0]?.favourites).toBe(1234);
    expect(characters.Page.characters[0]?.name.native).toBe("モンキー・D・ルフィ");
    expect(staff.Page.staff[0]?.id).toBe(2);
  });

  test("parses advanced media, people, and studio searches", () => {
    const pageInfo = { total: 1, hasNextPage: false };
    const mediaSearch = parseAniList(advancedMediaSearchResponseSchema, {
      Page: { pageInfo, media: [media] },
    });
    const people = parseAniList(advancedPeopleSearchResponseSchema, {
      Page: {
        pageInfo,
        characters: [{ id: 1, name: { full: "Luffy" }, image: { medium: "l.jpg" } }],
      },
    });
    const studios = parseAniList(advancedStudioSearchResponseSchema, {
      Page: {
        pageInfo,
        studios: [{ id: 3, name: "WIT STUDIO", isAnimationStudio: true, favourites: 10 }],
      },
    });

    expect(mediaSearch.Page.media[0]?.id).toBe(21);
    expect(people.Page.characters?.[0]?.name.full).toBe("Luffy");
    expect(studios.Page.studios[0]?.name).toBe("WIT STUDIO");
  });

  test("parses an anime calendar payload", () => {
    const calendar = parseAniList(animeCalendarResponseSchema, {
      Media: {
        id: 21,
        title: { english: "ONE PIECE" },
        coverImage: {},
        genres: [],
        airingSchedule: { nodes: [{ episode: 1123, airingAt: 1_700_000_000 }] },
      },
    });

    expect(calendar.Media?.airingSchedule.nodes?.[0]?.episode).toBe(1123);
  });

  test("parses a genre landing page", () => {
    const parsed = parseAniList(genreLandingResponseSchema, {
      anime: { media: [media] },
      manga: { media: [{ ...media, id: 30013, type: "MANGA", format: "MANGA" }] },
    });
    expect(parsed.anime.media[0]?.id).toBe(21);
    expect(parsed.manga.media[0]?.type).toBe("MANGA");
  });

  test("parses manga batches with chapters, volumes, authors, and typed reviews", () => {
    const person = {
      id: 1,
      name: { full: "Eiichiro Oda" },
      image: { medium: "x.jpg", large: "xl.jpg" },
    };
    const parsed = parseAniList(mangaPageBatchResponseSchema, {
      Media: {
        ...media,
        type: "MANGA",
        format: "MANGA",
        chapters: 1100,
        volumes: 105,
        countryOfOrigin: "JP",
        endDate: { year: 2022, month: 7, day: 4 },
        characters: {
          edges: [
            {
              role: "MAIN",
              vaJAPANESE: [
                { id: 2, name: { full: "VA" }, image: { medium: "va.jpg", large: "va-large.jpg" } },
              ],
              vaENGLISH: [],
              vaKOREAN: [],
              vaITALIAN: [],
              vaSPANISH: [],
              vaPORTUGUESE: [],
              vaFRENCH: [],
              vaGERMAN: [],
              node: person,
            },
          ],
        },
        staff: { edges: [{ role: "Story & Art", node: person }] },
        relations: { edges: [] },
        recommendations: { nodes: [] },
        reviews: {
          nodes: [
            {
              id: 1,
              user: { name: "Reviewer" },
              media: { id: 21, type: "MANGA", title: { english: "One Piece" }, coverImage: {} },
            },
          ],
        },
      },
    });

    expect(parsed.Media?.type).toBe("MANGA");
    expect(parsed.Media?.format).toBe("MANGA");
    expect(parsed.Media?.chapters).toBe(1100);
    expect(parsed.Media?.volumes).toBe(105);
    expect(parsed.Media?.countryOfOrigin).toBe("JP");
    expect(parsed.Media?.staff.edges?.[0]?.role).toBe("Story & Art");
    expect(
      parsed.Media?.characters.edges?.[0]?.voiceActorsByLanguage["JAPANESE"]?.[0]?.name.full,
    ).toBe("VA");
    expect(parsed.Media?.characters.edges?.[0]?.node.image.large).toBe("xl.jpg");
    expect(
      parsed.Media?.characters.edges?.[0]?.voiceActorsByLanguage["JAPANESE"]?.[0]?.image.large,
    ).toBe("va-large.jpg");
    expect(parsed.Media?.reviews.nodes[0]?.media?.type).toBe("MANGA");
  });

  test("parses user stats insights, custom list collections, and favourites pages", () => {
    const stats = parseAniList(userStatsInsightsResponseSchema, {
      User: {
        stats: {
          activityHistory: [{ date: 1_700_000_000, amount: 4, level: 3 }, null],
          favouredGenres: [{ genre: "Action", amount: 12 }],
          favouredTags: [{ tag: { id: 1, name: "Isekai" }, amount: 9 }],
          favouredActors: [
            {
              staff: { id: 95011, name: { full: "Kouichi Yamadera" }, image: { medium: "a.jpg" } },
              amount: 23,
            },
          ],
          favouredStaff: [],
          favouredStudios: [
            { studio: { id: 858, name: "WIT STUDIO", isAnimationStudio: true }, amount: 7 },
          ],
        },
      },
    });
    expect(stats.User?.stats?.activityHistory).toHaveLength(1);
    expect(stats.User?.stats?.favouredGenres[0]?.value).toBe("Action");
    expect(stats.User?.stats?.favouredTags[0]?.value.name).toBe("Isekai");
    expect(stats.User?.stats?.favouredActors[0]?.value.name.full).toBe("Kouichi Yamadera");
    expect(stats.User?.stats?.favouredStudios[0]?.value.name).toBe("WIT STUDIO");

    const entry = {
      id: 1,
      status: "CURRENT",
      progress: 3,
      score: 8.5,
      notes: "peak",
      repeat: 1,
      startedAt: { year: 2024, month: 1, day: 2 },
      completedAt: null,
      media: {
        id: 21,
        type: "ANIME",
        title: { romaji: "ONE PIECE" },
        coverImage: {},
        averageScore: 88,
      },
    };
    const collection = parseAniList(mediaListCollectionResponseSchema, {
      MediaListCollection: {
        hasNextChunk: true,
        lists: [
          { name: "All-time", isCustomList: true, status: "CURRENT", entries: [entry, null] },
          { name: "Watching", isCustomList: false, status: "CURRENT", entries: [] },
        ],
      },
    });
    expect(collection.MediaListCollection?.lists).toHaveLength(2);
    expect(collection.MediaListCollection?.lists[0]?.entries[0]?.notes).toBe("peak");
    expect(collection.MediaListCollection?.lists[0]?.entries[0]?.startedAt?.year).toBe(2024);

    const favourites = parseAniList(userFavouritesPageResponseSchema, {
      User: {
        favourites: {
          anime: { pageInfo: { total: 30, hasNextPage: true }, nodes: [media, null] },
          manga: { pageInfo: { total: 0, hasNextPage: false }, nodes: [] },
          characters: {
            pageInfo: { total: 1, hasNextPage: false },
            nodes: [{ id: 1, name: { full: "Luffy" }, image: { medium: "x.jpg" } }],
          },
          staff: { pageInfo: { total: 0, hasNextPage: false }, nodes: [] },
          studios: { pageInfo: { total: 0, hasNextPage: false }, nodes: [] },
        },
      },
    });
    expect(favourites.User?.favourites.anime.nodes).toHaveLength(1);
    expect(favourites.User?.favourites.anime.pageInfo.hasNextPage).toBe(true);
    expect(favourites.User?.favourites.characters.nodes[0]?.name.full).toBe("Luffy");
  });

  test("parses studio and character catalog browse responses", () => {
    const byStudio = parseAniList(browseByStudioResponseSchema, {
      Studio: {
        id: 858,
        name: "WIT STUDIO",
        media: {
          pageInfo: { total: 1, hasNextPage: false },
          nodes: [media, null],
        },
      },
    });
    expect(byStudio.Studio?.media.nodes).toHaveLength(1);
    expect(byStudio.Studio?.media.nodes[0]?.id).toBe(21);

    const byCharacter = parseAniList(browseByCharacterResponseSchema, {
      Character: {
        id: 40,
        name: { full: "Luffy Monkey" },
        media: { pageInfo: { total: 0, hasNextPage: false }, nodes: [] },
      },
    });
    expect(byCharacter.Character?.name.full).toBe("Luffy Monkey");
    expect(byCharacter.Character?.media.nodes).toEqual([]);

    const missing = parseAniList(browseByStudioResponseSchema, { Studio: null });
    expect(missing.Studio).toBeNull();
  });

  test("parses recommendation pairs", () => {
    const parsed = parseAniList(recommendationsResponseSchema, {
      Page: {
        pageInfo: { total: 1, hasNextPage: false },
        recommendations: [
          {
            id: 5,
            rating: 6219,
            user: { id: 7, name: "Kaizo" },
            media: { ...media, type: "ANIME" },
            mediaRecommendation: { ...media, id: 32281, title: { romaji: "Kimi no Na wa." } },
          },
          null,
        ],
      },
    });
    expect(parsed.Page.recommendations).toHaveLength(1);
    expect(parsed.Page.recommendations[0]?.rating).toBe(6219);
    expect(parsed.Page.recommendations[0]?.user?.name).toBe("Kaizo");
    expect(parsed.Page.recommendations[0]?.mediaRecommendation.title.romaji).toBe("Kimi no Na wa.");
  });

  test("parses activity feeds and forum threads with nested comments", () => {
    const feed = parseAniList(activityFeedResponseSchema, {
      Page: {
        pageInfo: { total: 2, hasNextPage: false },
        activities: [
          {
            id: 1,
            text: "hello world",
            createdAt: 1_700_000_000,
            likeCount: 3,
            replyCount: 1,
            user: { id: 7, name: "Kaizo", avatar: { medium: "a.jpg" } },
          },
          {
            id: 2,
            status: "watched episode",
            progress: "1 - 2",
            createdAt: 1_700_000_100,
            likeCount: 0,
            replyCount: 0,
            user: { id: 8, name: "Rei" },
            media: {
              id: 21,
              type: "ANIME",
              title: { romaji: "ONE PIECE" },
              coverImage: { large: "c.jpg" },
              episodes: 1000,
            },
          },
          null,
        ],
      },
    });
    expect(feed.Page.activities).toHaveLength(2);
    expect(feed.Page.activities[0]).toMatchObject({ kind: "text", text: "hello world" });
    expect(feed.Page.activities[1]).toMatchObject({
      kind: "list",
      status: "watched episode",
      progress: "1 - 2",
    });

    const threads = parseAniList(threadsResponseSchema, {
      Page: {
        pageInfo: { total: 1, hasNextPage: false },
        threads: [
          {
            id: 9,
            title: "News",
            replyCount: 4,
            viewCount: 100,
            likeCount: 2,
            isSticky: true,
            isLocked: false,
            user: { id: 7, name: "Kaizo" },
            categories: [{ id: 8, name: "News" }],
            mediaCategories: [],
          },
        ],
      },
    });
    expect(threads.Page.threads[0]?.isSticky).toBe(true);
    expect(threads.Page.threads[0]?.categories[0]?.name).toBe("News");

    const detail = parseAniList(threadDetailResponseSchema, {
      Thread: {
        id: 9,
        title: "News",
        body: "hello",
        replyCount: 1,
        viewCount: 100,
        likeCount: 2,
        isSticky: false,
        isLocked: false,
        user: { id: 7, name: "Kaizo" },
        categories: [],
        mediaCategories: [],
      },
      comments: {
        pageInfo: { total: 1, hasNextPage: false },
        threadComments: [
          {
            id: 50,
            comment: "first",
            likeCount: 1,
            createdAt: 1_700_000_000,
            user: { id: 7, name: "Kaizo" },
            childComments: [
              {
                id: 51,
                comment: "reply",
                createdAt: 1_700_000_100,
                user: { id: 8, name: "Rei" },
                childComments: null,
              },
            ],
          },
        ],
      },
    });
    expect(detail.Thread?.body).toBe("hello");
    expect(detail.comments.threadComments[0]?.replies[0]?.comment).toBe("reply");
    expect(detail.comments.threadComments[0]?.replies[0]?.user.name).toBe("Rei");
  });

  test("parses public user profiles", () => {
    const user = parseAniList(userProfileResponseSchema, {
      User: {
        id: 1,
        name: "KaizokuOtaku",
        about: "<p>Hi</p>",
        avatar: { medium: "a.jpg" },
        bannerImage: "b.jpg",
        createdAt: 1_700_000_000,
        siteUrl: "https://anilist.co/user/1",
        statistics: {
          anime: { count: 10, meanScore: 80, minutesWatched: 1440, episodesWatched: 24 },
          manga: { count: 2, meanScore: 0, chaptersRead: 50, volumesRead: 5 },
        },
        favourites: {
          anime: { nodes: [media] },
          manga: { nodes: [] },
          characters: {
            nodes: [{ id: 1, name: { full: "Luffy" }, image: { medium: "l.jpg" } }],
          },
          staff: { nodes: [] },
          studios: {
            nodes: [{ id: 3, name: "WIT STUDIO", isAnimationStudio: true, favourites: 1 }],
          },
        },
      },
    });
    expect(user.User?.statistics.anime.minutesWatched).toBe(1440);
    expect(user.User?.statistics.manga.meanScore).toBe(0);
    expect(user.User?.favourites.anime.nodes?.[0]?.id).toBe(21);
    expect(user.User?.favourites.characters.nodes?.[0]?.name.full).toBe("Luffy");
  });

  test("parses the combined profile bundle with insights", () => {
    const parsed = parseAniList(userProfileResponseSchema, {
      User: {
        id: 1,
        name: "KaizokuOtaku",
        avatar: {},
        statistics: {
          anime: {
            count: 10,
            meanScore: 80,
            statuses: [{ status: "COMPLETED", count: 7 }],
            releaseYears: [{ releaseYear: 2020, count: 2 }],
          },
          manga: { count: 0, meanScore: 0 },
        },
        stats: {
          activityHistory: [],
          favouredGenres: [{ genre: "Action", amount: 4 }],
          favouredTags: [],
          favouredActors: [],
          favouredStaff: [],
          favouredStudios: [],
        },
        favourites: {
          anime: { nodes: [] },
          manga: { nodes: [] },
          characters: { nodes: [] },
          staff: { nodes: [] },
          studios: { nodes: [] },
        },
      },
    });

    expect(parsed.User?.statistics.anime.statuses?.[0]?.count).toBe(7);
    expect(parsed.User?.stats?.favouredGenres[0]).toEqual({ value: "Action", amount: 4 });
  });

  test("parses a user list bundle with a custom-list chunk", () => {
    const parsed = parseAniList(userListBundleResponseSchema, {
      Page: { pageInfo: { total: 0, hasNextPage: false }, mediaList: [] },
      anime: {
        hasNextChunk: true,
        lists: [{ name: "Favorites", isCustomList: true, entries: [] }],
      },
      manga: null,
    });

    expect(parsed.anime?.hasNextChunk).toBe(true);
    expect(parsed.anime?.lists[0]?.name).toBe("Favorites");
    expect(parsed.manga).toBeNull();
  });

  test("parses batched franchise, airing, custom-list, and user-id responses", () => {
    const franchise = parseAniList(franchiseBatchResponseSchema, {
      Page: {
        media: [{ ...media, relations: { edges: [] } }, null],
      },
    });
    expect(franchise.Page.media).toHaveLength(1);
    expect(franchise.Page.media[0]?.id).toBe(21);

    const counts = parseAniList(airingWeekCountsBatchResponseSchema, {
      p0: {
        pageInfo: { hasNextPage: true },
        airingSchedules: [{ airingAt: 1_700_000_000 }],
      },
      p1: { pageInfo: { hasNextPage: false }, airingSchedules: [] },
      p2: { pageInfo: { hasNextPage: false }, airingSchedules: null },
    });
    expect(counts.p0.airingSchedules[0]?.airingAt).toBe(1_700_000_000);
    expect(counts.p2.airingSchedules).toEqual([]);

    const calendar = parseAniList(airingCalendarBatchResponseSchema, {
      p0: {
        pageInfo: { hasNextPage: false },
        airingSchedules: [
          {
            episode: 1,
            airingAt: 1_700_000_000,
            media: { id: 21, title: { romaji: "One Piece" }, genres: ["Action"] },
          },
          { episode: 2, airingAt: 1_700_000_100, media: null },
        ],
      },
      p1: { pageInfo: { hasNextPage: false }, airingSchedules: [] },
      p2: { pageInfo: { hasNextPage: false }, airingSchedules: [] },
    });
    expect(calendar.p0.airingSchedules[0]?.media?.id).toBe(21);
    expect(calendar.p0.airingSchedules[0]?.media?.genres).toEqual(["Action"]);
    expect(calendar.p0.airingSchedules[1]?.media).toBeUndefined();

    const dayBatch = parseAniList(airingDayBatchResponseSchema, {
      p0: {
        pageInfo: { hasNextPage: true },
        airingSchedules: [{ episode: 1, airingAt: 1_700_000_000, media: null }],
      },
      p1: { pageInfo: { hasNextPage: false }, airingSchedules: null },
      p2: { pageInfo: { hasNextPage: false }, airingSchedules: [] },
    });
    expect(dayBatch.p0.airingSchedules[0]?.episode).toBe(1);
    expect(dayBatch.p1.airingSchedules).toEqual([]);

    const dayPair = parseAniList(airingDayPairBatchResponseSchema, {
      p0: { pageInfo: { hasNextPage: true }, airingSchedules: null },
      p1: { pageInfo: { hasNextPage: false }, airingSchedules: [] },
    });
    expect(dayPair.p0.airingSchedules).toEqual([]);
    expect(dayPair.p1.pageInfo.hasNextPage).toBe(false);

    const collections = parseAniList(mediaListCollectionBatchResponseSchema, {
      anime: { hasNextChunk: false, lists: [] },
      manga: null,
    });
    expect(collections.anime?.hasNextChunk).toBe(false);
    expect(collections.manga).toBeNull();

    const user = parseAniList(userIdResponseSchema, { User: { id: 7, name: "Rei" } });
    expect(user.User?.id).toBe(7);
    expect(parseAniList(userIdResponseSchema, { User: null }).User).toBeNull();
  });

  test("parses the sitemap id page and drops removed entries", () => {
    const parsed = parseAniList(sitemapIdsResponseSchema, {
      Page: { media: [{ id: 21 }, null, { id: 22 }] },
    });
    expect(parsed.Page.media.map((media) => media.id)).toEqual([21, 22]);
  });

  test("parses batched browse vocabulary", () => {
    const parsed = parseAniList(browseVocabularyResponseSchema, {
      MediaTagCollection: [
        { name: "Isekai", category: "Theme-Fantasy", isAdult: false },
        { name: "Hentai", category: "Theme", isAdult: true },
        null,
      ],
      ExternalLinkSourceCollection: [
        { id: 1, site: "Crunchyroll", type: "STREAMING" },
        { id: 2, site: "Official", type: "INFO" },
        null,
      ],
    });
    expect(parsed.MediaTagCollection).toHaveLength(2);
    expect(parsed.ExternalLinkSourceCollection).toHaveLength(2);
    expect(parsed.ExternalLinkSourceCollection[0]?.site).toBe("Crunchyroll");
  });

  test("parses cast and review subpage queries with their shared media header", () => {
    const cast = parseAniList(mediaCastResponseSchema, {
      Media: {
        ...media,
        characters: {
          pageInfo: { total: 0, hasNextPage: false },
          edges: [],
        },
      },
    });
    expect(cast.Media?.title).toEqual({ romaji: "ONE PIECE", english: "ONE PIECE" });
    expect(cast.Media?.characters.pageInfo.hasNextPage).toBe(false);

    const reviews = parseAniList(mediaReviewsResponseSchema, {
      media,
      Page: {
        pageInfo: { total: 0, hasNextPage: false },
        reviews: [],
      },
    });
    expect(reviews.media?.id).toBe(21);
    expect(reviews.Page.reviews).toEqual([]);
  });

  test("parses sitemap title buckets and drops null media", () => {
    const empty = { media: [] };
    const parsed = parseAniList(sitemapBucketsResponseSchema, {
      animeTop100a: {
        media: [{ id: 21, title: { english: "One Piece", romaji: null } }, null],
      },
      animeTop100b: { media: [{ id: 22, title: null }] },
      animeAllTimePopular: empty,
      animeAllTimePopular2: empty,
      animeTrending: empty,
      animeUpcoming: empty,
      mangaPopular: empty,
      mangaTop: empty,
      mangaTrending: empty,
      mangaNewest: empty,
    });
    expect(parsed.animeTop100a.media).toHaveLength(1);
    expect(parsed.animeTop100a.media[0]?.title).toEqual({ english: "One Piece" });
    expect(parsed.animeTop100b.media[0]?.title).toEqual({});
  });

  test("parses the franchise relation graph", () => {
    const parsed = parseAniList(franchiseResponseSchema, {
      Media: {
        id: 21,
        title: { english: "One Piece" },
        coverImage: {},
        genres: [],
        relations: {
          edges: [
            {
              relationType: "SEQUEL",
              node: {
                id: 22,
                type: "ANIME",
                title: { english: "One Piece Film: Red" },
                coverImage: {},
                format: "MOVIE",
                startDate: { year: 2022, month: 8, day: 6 },
              },
            },
            { relationType: "SOURCE", node: null },
          ],
        },
      },
    });

    expect(parsed.Media?.relations.edges).toHaveLength(2);
    expect(parsed.Media?.relations.edges[0]?.node?.id).toBe(22);
  });

  test("parses detail extras: tags, stats, rankings, and reviews", () => {
    const parsed = parseAniList(animePageBatchResponseSchema, {
      Media: {
        ...media,
        tags: [
          {
            id: 1,
            name: "Isekai",
            category: "Theme-Fantasy",
            rank: 92,
            isGeneralSpoiler: false,
            isMediaSpoiler: false,
            isAdult: false,
          },
        ],
        stats: {
          scoreDistribution: [{ score: 90, amount: 120 }],
          statusDistribution: [{ status: "CURRENT", amount: 40 }],
          airingProgression: [{ episode: 1, score: 82.5 }],
        },
        rankings: [
          {
            rank: 1,
            type: "RATED",
            format: "TV",
            year: 2026,
            season: "FALL",
            allTime: false,
            context: "highest rated",
          },
        ],
        characters: { edges: [] },
        staff: { edges: [] },
        relations: {
          edges: [
            {
              relationType: "SOURCE",
              node: {
                id: 2,
                type: "MANGA",
                siteUrl: "https://anilist.co/manga/2",
                title: { romaji: "Source" },
                coverImage: {},
              },
            },
          ],
        },
        recommendations: {
          nodes: [
            {
              rating: 6219,
              user: { id: 7, name: "Recommender" },
              mediaRecommendation: media,
            },
          ],
        },
        airingSchedule: { nodes: [] },
        reviews: {
          nodes: [
            {
              id: 3,
              summary: "Great",
              rating: 10,
              ratingAmount: 12,
              score: 92,
              createdAt: 1_700_000_000,
              siteUrl: "https://anilist.co/review/3",
              user: {
                name: "Reviewer",
                avatar: { medium: "https://example.com/avatar.png" },
              },
            },
          ],
        },
      },
    });

    expect(parsed.Media?.tags?.[0]?.name).toBe("Isekai");
    expect(parsed.Media?.stats?.scoreDistribution[0]?.amount).toBe(120);
    expect(parsed.Media?.stats?.airingProgression[0]?.score).toBe(82.5);
    expect(parsed.Media?.recommendations.nodes?.[0]?.rating).toBe(6219);
    expect(parsed.Media?.recommendations.nodes?.[0]?.user?.name).toBe("Recommender");
    expect(parsed.Media?.rankings?.[0]?.rank).toBe(1);
    expect(parsed.Media?.reviews.nodes).toHaveLength(1);
    expect(parsed.Media?.relations.edges?.[0]?.node?.type).toBe("MANGA");
  });
});
