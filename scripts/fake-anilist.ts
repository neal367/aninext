import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

/**
 * Minimal AniList GraphQL fixture for local browser smoke/a11y tests.
 *
 * Covers the operations visited by the Playwright routes (browse collections,
 * home feed, detail batches, search, reviews, genre landing, popular people,
 * airing week/day, browse vocabulary, birthdays and per-title calendar).
 * Anything else gets a GraphQL error so route shells fall back to their normal
 * error panels, exactly as an upstream outage would.
 */
export interface FakeAniListServer {
  endpoint: string;
  setAssetBaseUrl(baseUrl: string): void;
  stop(): Promise<void>;
}

const FIXTURE_IMAGE_PREFIX =
  "data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='16'%20height='16'%3E%3Crect%20width='16'%20height='16'%20fill='%23ff5433'/%3E%3C!--";
const FIXTURE_IMAGE_SUFFIX = "--%3E%3C/svg%3E";

function fixtureImage(label: string): string {
  return FIXTURE_IMAGE_PREFIX + label + FIXTURE_IMAGE_SUFFIX;
}

function intVariable(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Math.trunc(Number(value));
  }
  return fallback;
}

function fixtureTitle(
  id: number,
  mediaType: "ANIME" | "MANGA",
): { romaji: string; english: string; userPreferred: string } {
  const label = `Fixture ${mediaType === "MANGA" ? "Manga" : "Anime"} ${id}`;
  return { romaji: label, english: label, userPreferred: label };
}

function browseMedia(
  id: number,
  index: number,
  mediaType: "ANIME" | "MANGA",
  assetBaseUrl: string,
): Record<string, unknown> {
  const base = assetBaseUrl.replace(/\/+$/, "");
  return {
    id,
    type: mediaType,
    title: fixtureTitle(id, mediaType),
    coverImage: {
      extraLarge: `${base}/icon?cover=${id}`,
      large: fixtureImage(`/media/large/${id}`),
      medium: fixtureImage(`/media/medium/${id}`),
      color: "#ff5433",
    },
    bannerImage: fixtureImage(`/media/banner/${id}`),
    description: `<p>Fixture synopsis for ${fixtureTitle(id, mediaType).english}.</p>`,
    format: mediaType === "MANGA" ? "MANGA" : "TV",
    status: "RELEASING",
    episodes: mediaType === "MANGA" ? null : 12,
    chapters: mediaType === "MANGA" ? 50 : null,
    volumes: null,
    season: "WINTER",
    seasonYear: 2026,
    startDate: { year: 2026, month: 1, day: 1 },
    genres: ["Action", "Adventure"],
    averageScore: 80,
    popularity: 1000 + index,
    studios: { nodes: [{ id: 1, name: "Fixture Studio" }] },
  };
}

function airingMedia(id = 900): Record<string, unknown> {
  return {
    id,
    type: "ANIME",
    title: fixtureTitle(id, "ANIME"),
    coverImage: {
      extraLarge: fixtureImage(`/media/extraLarge/${id}`),
      large: fixtureImage(`/media/large/${id}`),
      medium: fixtureImage(`/media/medium/${id}`),
      color: "#ff5433",
    },
    bannerImage: fixtureImage(`/media/banner/${id}`),
    format: "TV",
    status: "RELEASING",
    episodes: 12,
    duration: 24,
    genres: ["Action"],
    externalLinks: [{ url: "https://www.google.com/stream", site: "Example", type: "STREAMING" }],
  };
}

function fixtureReview(id: number, mediaId: number, mediaType: "ANIME" | "MANGA", base: string) {
  const media = browseMedia(mediaId, 0, mediaType, base);
  return {
    id,
    summary: `Fixture review ${id}`,
    body: `## Fixture review ${id}\n\nA deterministic review body for browser checks.`,
    rating: 80,
    ratingAmount: 12,
    score: 8,
    createdAt: Math.floor(Date.now() / 1000) - 3600,
    updatedAt: Math.floor(Date.now() / 1000) - 1800,
    siteUrl: `https://anilist.co/review/${id}`,
    user: {
      id: 700 + id,
      name: `Fixture Reviewer ${id}`,
      avatar: { medium: fixtureImage(`/avatar/${id}`) },
    },
    media: {
      id: mediaId,
      type: mediaType,
      title: fixtureTitle(mediaId, mediaType),
      coverImage: media["coverImage"],
    },
  };
}

function detailMedia(id: number, mediaType: "ANIME" | "MANGA", base: string) {
  const media = browseMedia(id, 0, mediaType, base);
  const now = Math.floor(Date.now() / 1000);
  return {
    ...media,
    idMal: id + 100_000,
    endDate: mediaType === "ANIME" ? null : { year: 2026, month: 12, day: 31 },
    countryOfOrigin: "JP",
    source: "MANGA",
    duration: 24,
    meanScore: 80,
    weightedScore: 80,
    isLicensed: true,
    favourites: 1234,
    synonyms: [],
    nextAiringEpisode:
      mediaType === "ANIME"
        ? { episode: 2, airingAt: now + 86_400, timeUntilAiring: 86_400 }
        : null,
    streamingEpisodes:
      mediaType === "ANIME"
        ? [
            {
              id: 1,
              title: "Episode 1",
              thumbnail: fixtureImage("/media/episode/1"),
              url: "https://example.com/episode/1",
              site: "Example",
            },
          ]
        : [],
    trailer: { id: "fixture-trailer", site: "youtube", thumbnail: fixtureImage("/media/trailer") },
    externalLinks: [{ url: "https://www.google.com/stream", site: "Example", type: "STREAMING" }],
    tags: [
      {
        id: 1,
        name: "Action",
        description: "Fixture tag",
        category: "Genre",
        rank: 80,
        isGeneralSpoiler: false,
        isMediaSpoiler: false,
        isAdult: false,
      },
    ],
    stats: {
      scoreDistribution: [{ score: 80, amount: 10 }],
      statusDistribution: [{ status: "CURRENT", amount: 10 }],
      airingProgression: [],
    },
    rankings: [],
    trends: {
      nodes: [{ date: now, trending: 100, averageScore: 80, popularity: 1000 }],
    },
    characters: { edges: [] },
    staff: { edges: [] },
    relations: { edges: [] },
    recommendations: {
      nodes: Array.from({ length: 6 }, (_, index) => ({
        mediaRecommendation: browseMedia(
          (mediaType === "MANGA" ? 600 : 500) + index,
          index,
          mediaType,
          base,
        ),
        rating: 1200 - index * 150,
        user: { id: 6000 + index, name: `Fixture Recommender ${index + 1}` },
      })),
    },
    reviews: { nodes: [] },
    airingSchedule: {
      nodes: mediaType === "ANIME" ? [{ episode: 2, airingAt: now + 86_400 }] : [],
    },
  };
}

function fixturePerson(id: number, kind: "character" | "staff") {
  return {
    id,
    name: { full: `Fixture ${kind === "character" ? "Character" : "Staff"} ${id}`, native: null },
    image: {
      large: fixtureImage(`/${kind}/large/${id}`),
      medium: fixtureImage(`/${kind}/medium/${id}`),
    },
    favourites: 100 - (id % 50),
  };
}

export function operationNameFromQuery(query: string): string | null {
  const match = /\bquery\s+([A-Za-z_][A-Za-z0-9_]*)/.exec(query);
  return match?.[1] ?? null;
}

/** Returns the GraphQL data object for a fixture operation, or undefined if unsupported. */
export function fixtureResponse(
  operation: string,
  variables: Record<string, unknown>,
  assetBaseUrl: string,
): unknown | undefined {
  const base = assetBaseUrl.replace(/\/+$/, "");

  switch (operation) {
    case "BrowseCollection": {
      const page = Math.max(1, intVariable(variables["page"], 1));
      const perPage = Math.min(50, Math.max(1, intVariable(variables["perPage"], 25)));
      const mediaType = variables["type"] === "MANGA" ? "MANGA" : "ANIME";
      return {
        Page: {
          pageInfo: { total: perPage * 2, hasNextPage: page < 2 },
          media: Array.from({ length: perPage }, (_, index) => {
            const id = page * 1000 + index + 1;
            return browseMedia(id, index, mediaType, base);
          }),
        },
      };
    }

    case "PopularCharacters": {
      const page = Math.max(1, intVariable(variables["page"], 1));
      return {
        Page: {
          pageInfo: { total: 50, hasNextPage: false },
          characters:
            page === 1
              ? Array.from({ length: 50 }, (_, index) => {
                  const id = 5000 + index;
                  return {
                    id,
                    name: { full: `Fixture Character ${index + 1}`, native: null },
                    image: {
                      large: fixtureImage(`/character/large/${id}`),
                      medium: fixtureImage(`/character/medium/${id}`),
                    },
                    favourites: 100 - index,
                  };
                })
              : [],
        },
      };
    }

    case "BrowseVocabulary":
      return {
        MediaTagCollection: [
          { name: "Action", category: "Genre", isAdult: false },
          { name: "Adventure", category: "Genre", isAdult: false },
        ],
        ExternalLinkSourceCollection: [{ id: 1, site: "Crunchyroll", type: "STREAMING" }],
      };

    case "AiringWeekCounts": {
      const start = intVariable(variables["start"], 0);
      const end = intVariable(variables["end"], start + 9 * 86_400);
      const airingSchedules: { airingAt: number }[] = [];
      for (let day = 1; day <= 7; day += 1) {
        const airingAt = start + day * 86_400 + 12 * 3600;
        if (airingAt >= start && airingAt < end) airingSchedules.push({ airingAt });
      }
      const empty = { pageInfo: { hasNextPage: false }, airingSchedules: [] };
      return {
        p0: { pageInfo: { hasNextPage: false }, airingSchedules },
        p1: empty,
        p2: empty,
      };
    }

    case "AiringDay": {
      const start = intVariable(variables["start"], 0);
      const end = intVariable(variables["end"], start + 86_400);
      return {
        Page: {
          pageInfo: { hasNextPage: false },
          airingSchedules: [
            { episode: 1, airingAt: Math.floor((start + end) / 2), media: airingMedia() },
          ],
        },
      };
    }

    case "AnimeCalendar": {
      const id = intVariable(variables["id"], 21);
      const now = Math.floor(Date.now() / 1000);
      return {
        Media: {
          id,
          title: fixtureTitle(id, "ANIME"),
          coverImage: { medium: fixtureImage(`/media/medium/${id}`) },
          genres: ["Action"],
          airingSchedule: {
            nodes: [
              { episode: 1, airingAt: now + 86_400 },
              { episode: 2, airingAt: now + 7 * 86_400 },
            ],
          },
        },
      };
    }

    case "HomeFeed": {
      const now = Math.floor(Date.now() / 1000);
      const mediaList = (count: number, type: "ANIME" | "MANGA", offset = 0) =>
        Array.from({ length: count }, (_, index) =>
          browseMedia(index + 1 + offset, index, type, base),
        );
      return {
        trending: { media: mediaList(14, "ANIME") },
        popular: { media: mediaList(10, "ANIME", 100) },
        upcoming: { media: mediaList(8, "ANIME", 200) },
        top100: { media: mediaList(10, "ANIME", 300) },
        mangaTrending: { media: mediaList(10, "MANGA", 400) },
        reviews: {
          reviews: Array.from({ length: 6 }, (_, index) =>
            fixtureReview(index + 1, 21 + index, index % 2 === 0 ? "ANIME" : "MANGA", base),
          ),
        },
        airing: {
          airingSchedules: Array.from({ length: 6 }, (_, index) => ({
            episode: index + 1,
            airingAt: now + (index + 1) * 2_700,
            media: airingMedia(900 + index),
          })),
        },
      };
    }

    case "Birthdays":
      return {
        characters: {
          characters: Array.from({ length: 4 }, (_, index) =>
            fixturePerson(8_000 + index, "character"),
          ),
        },
        staff: {
          staff: Array.from({ length: 4 }, (_, index) => fixturePerson(9_000 + index, "staff")),
        },
      };

    case "AnimePageBatch": {
      const id = intVariable(variables["id"], 21);
      return { Media: detailMedia(id, "ANIME", base) };
    }

    case "MangaPageBatch": {
      const id = intVariable(variables["id"], 105778);
      return { Media: detailMedia(id, "MANGA", base) };
    }

    case "MediaHeader": {
      const id = intVariable(variables["id"], 21);
      const mediaType = variables["type"] === "MANGA" ? "MANGA" : "ANIME";
      return { Media: detailMedia(id, mediaType, base) };
    }

    case "AdvancedMediaSearch": {
      const isManga = variables["type"] === "MANGA";
      return {
        Page: {
          pageInfo: { total: 10, hasNextPage: false },
          media: Array.from({ length: 10 }, (_, index) =>
            browseMedia(index + 1, index, isManga ? "MANGA" : "ANIME", base),
          ),
        },
      };
    }

    case "ReviewsIndex":
      return {
        Page: {
          pageInfo: { total: 2, hasNextPage: false },
          reviews: [fixtureReview(1, 21, "ANIME", base), fixtureReview(2, 22, "MANGA", base)],
        },
      };

    case "GenreLanding":
      return {
        anime: {
          media: Array.from({ length: 12 }, (_, index) =>
            browseMedia(index + 1, index, "ANIME", base),
          ),
        },
        manga: {
          media: Array.from({ length: 12 }, (_, index) =>
            browseMedia(1000 + index + 1, index, "MANGA", base),
          ),
        },
      };

    default:
      return undefined;
  }
}

export async function startFakeAniList(): Promise<FakeAniListServer> {
  let assetBaseUrl = "";

  const handle = async (request: IncomingMessage, response: ServerResponse) => {
    if (request.method !== "POST" || request.url?.split("?")[0] !== "/graphql") {
      response.writeHead(404, { "Content-Type": "text/plain" });
      response.end("Not found");
      return;
    }

    const chunks: Buffer[] = [];
    for await (const chunk of request) {
      chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    }

    let payload: unknown;
    try {
      payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      response.writeHead(400, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ errors: [{ message: "Invalid JSON body" }] }));
      return;
    }

    const body =
      typeof payload === "object" && payload !== null
        ? (payload as { query?: unknown; variables?: unknown })
        : { query: undefined, variables: undefined };
    const variables =
      typeof body.variables === "object" &&
      body.variables !== null &&
      !Array.isArray(body.variables)
        ? (body.variables as Record<string, unknown>)
        : {};

    response.writeHead(200, { "Content-Type": "application/json" });
    if (typeof body.query !== "string") {
      response.end(JSON.stringify({ errors: [{ message: "Missing GraphQL query" }] }));
      return;
    }

    const operation = operationNameFromQuery(body.query);
    const data = operation ? fixtureResponse(operation, variables, assetBaseUrl) : undefined;
    if (data === undefined) {
      response.end(
        JSON.stringify({
          errors: [{ message: `Fixture AniList has no response for ${operation ?? "unknown"}` }],
        }),
      );
      return;
    }
    response.end(JSON.stringify({ data }));
  };

  const server = createServer((request, response) => {
    void handle(request, response).catch((error: unknown) => {
      if (!response.headersSent) response.writeHead(500, { "Content-Type": "application/json" });
      response.end(
        JSON.stringify({
          errors: [{ message: error instanceof Error ? error.message : String(error) }],
        }),
      );
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const address = server.address();
  if (typeof address !== "object" || address === null) {
    server.close();
    throw new Error("Fake AniList server did not get a TCP port");
  }

  return {
    endpoint: `http://127.0.0.1:${address.port}/graphql`,
    setAssetBaseUrl(value: string) {
      assetBaseUrl = value;
    },
    stop: async () => {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    },
  };
}
