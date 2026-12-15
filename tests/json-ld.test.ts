import { describe, expect, test } from "bun:test";

import {
  animeJsonLd,
  characterJsonLd,
  collectionJsonLd,
  mangaJsonLd,
  reviewJsonLd,
  staffJsonLd,
  studioJsonLd,
  userJsonLd,
} from "@/features/anime/lib/json-ld";
import { SITE_URL } from "@/lib/site";

import type { Media, Review, StaffEdge, UserProfile } from "@/features/anime/types/anime";

const manga: Media = {
  id: 30013,
  type: "MANGA",
  title: { english: "One Piece" },
  coverImage: {},
  genres: ["Action", "Adventure"],
  startDate: { year: 1997 },
};

const author: StaffEdge = {
  role: "Story & Art",
  node: { id: 96881, name: { full: "Eiichirou Oda" }, image: { medium: "oda.jpg" } },
};

describe("manga JSON-LD", () => {
  test("uses Book, the manga route, and primary authors", () => {
    const data = mangaJsonLd(manga, [author]);

    expect(data["@type"]).toBe("Book");
    expect(data["url"]).toBe(`${SITE_URL}/manga/30013/one-piece`);
    expect(data["author"]).toEqual([{ "@type": "Person", name: "Eiichirou Oda" }]);
  });

  test("uses readable slug URLs for media and profile entities", () => {
    const anime: Media = {
      id: 21,
      type: "ANIME",
      title: { english: "Attack on Titan" },
      coverImage: {},
      genres: [],
    };
    expect(animeJsonLd(anime)["url"]).toBe(`${SITE_URL}/anime/21/attack-on-titan`);

    const staff = {
      id: 96881,
      name: { full: "Eiichirou Oda" },
      image: {},
      staffMedia: [],
      characterMedia: [],
    };
    expect(staffJsonLd(staff)["url"]).toBe(`${SITE_URL}/staff/96881/eiichirou-oda`);

    const character = {
      id: 40,
      name: { full: "Monkey D. Luffy" },
      image: {},
      appearances: [],
    };
    expect(characterJsonLd(character)["url"]).toBe(`${SITE_URL}/character/40/monkey-d-luffy`);

    const studio = {
      id: 14,
      name: "MAPPA",
      isAnimationStudio: true,
      productions: [],
      productionPageInfo: { total: 0, hasNextPage: false },
    };
    expect(studioJsonLd(studio)["url"]).toBe(`${SITE_URL}/studio/14/mappa`);
  });

  test("builds a Person graph for a public profile", () => {
    const user: UserProfile = {
      id: 1,
      name: "KaizokuOtaku",
      about: "Anime fan",
      avatar: { large: "a.jpg" },
      siteUrl: "https://anilist.co/user/1",
      statistics: {
        anime: { count: 1, meanScore: 80 },
        manga: { count: 0, meanScore: 0 },
      },
      favourites: { anime: [], manga: [], characters: [], staff: [], studios: [] },
      insights: {
        anime: { statuses: [], releaseYears: [] },
        manga: { statuses: [], releaseYears: [] },
      },
      stats: null,
    };

    const data = userJsonLd(user);

    expect(data["@type"]).toBe("Person");
    expect(data["url"]).toBe(`${SITE_URL}/user/KaizokuOtaku`);
    expect(data["sameAs"]).toBe("https://anilist.co/user/1");
  });

  test("builds a manga collection ItemList with manga URLs", () => {
    const data = collectionJsonLd("newest", [manga], {}, "MANGA");
    const items = data["itemListElement"] as Array<{ url: string }>;

    expect(data["url"]).toBe(`${SITE_URL}/manga/newest`);
    expect(items[0]?.url).toBe(`${SITE_URL}/manga/30013/one-piece`);
  });

  test("routes a manga review to the manga detail page", () => {
    const review: Review = {
      id: 1,
      user: { name: "Reviewer" },
      media: {
        id: 30013,
        type: "MANGA",
        title: { english: "One Piece" },
        coverImage: {},
      },
    };

    const data = reviewJsonLd(review);
    const item = data["itemReviewed"] as { "@type": string; url: string };

    expect(item["@type"]).toBe("Book");
    expect(item.url).toBe(`${SITE_URL}/manga/30013/one-piece`);
  });
});
