import "./arktype.config";
import { type } from "arktype";

import { AniListError } from "@/lib/anilist-errors";

import { FILTER_FORMATS, FILTER_STATUSES } from "./filter-core";
import { SEASONS } from "./season";

import type {
  AiringScheduleNode,
  Media,
  MediaExternalLink,
  MediaFormat,
  MediaSeason,
  MediaStatus,
  RelationEdge,
  StreamingEpisode,
  Studio,
  Trailer,
} from "@/features/anime/types/anime";

const optionalString = type("string | null").pipe((value) => value ?? undefined);
const optionalNumber = type("number | null").pipe((value) => value ?? undefined);

const mediaFormat = type("string | null").pipe((value): MediaFormat | undefined => {
  if (value === null) return undefined;
  return (FILTER_FORMATS as readonly string[]).includes(value) ? (value as MediaFormat) : undefined;
});

const mediaStatus = type("string | null").pipe((value): MediaStatus | undefined => {
  if (value === null) return undefined;
  return (FILTER_STATUSES as readonly string[]).includes(value)
    ? (value as MediaStatus)
    : undefined;
});

const mediaSeason = type("string | null").pipe((value): MediaSeason | undefined => {
  if (value === null) return undefined;
  return (SEASONS as readonly string[]).includes(value) ? (value as MediaSeason) : undefined;
});

const title = type({
  "romaji?": optionalString,
  "english?": optionalString,
  "native?": optionalString,
  "userPreferred?": optionalString,
})
  .or("null")
  .pipe((value) => value ?? {});

const cover = type({
  "extraLarge?": optionalString,
  "large?": optionalString,
  "medium?": optionalString,
  "color?": optionalString,
})
  .or("null")
  .pipe((value) => value ?? {});

const studio = type({
  id: "number.integer",
  name: "string",
  "siteUrl?": optionalString,
});

const studios = type({
  nodes: studio
    .array()
    .or("null")
    .pipe((value) => value ?? []),
})
  .or("null")
  .pipe((value): { nodes: Studio[] } | undefined => value ?? undefined);

const nextAiringEpisode = type({
  episode: "number.integer",
  airingAt: "number.integer",
  timeUntilAiring: "number.integer",
})
  .or("null")
  .pipe((value) => value ?? undefined);

const streamingEpisode = type({
  "id?": optionalNumber,
  "title?": optionalString,
  "thumbnail?": optionalString,
  "url?": optionalString,
  "site?": optionalString,
});

const streamingEpisodes = streamingEpisode
  .array()
  .or("null")
  .pipe((value): StreamingEpisode[] | undefined => value ?? undefined);

const trailer = type({
  "id?": optionalString,
  "site?": optionalString,
  "thumbnail?": optionalString,
})
  .or("null")
  .pipe((value): Trailer | undefined => value ?? undefined);

const externalLink = type({
  url: "string",
  site: "string",
  "type?": optionalString,
  "icon?": optionalString,
  "color?": optionalString,
});

const externalLinks = externalLink
  .array()
  .or("null")
  .pipe((value): MediaExternalLink[] | undefined => value ?? undefined);

const mediaDefinition = {
  id: "number.integer",
  "idMal?": optionalNumber,
  title,
  coverImage: cover,
  "bannerImage?": optionalString,
  "description?": optionalString,
  "format?": mediaFormat,
  "status?": mediaStatus,
  "episodes?": optionalNumber,
  "duration?": optionalNumber,
  "season?": mediaSeason,
  "seasonYear?": optionalNumber,
  genres: type("string[] | null").pipe((value) => value ?? []),
  "averageScore?": optionalNumber,
  "meanScore?": optionalNumber,
  "popularity?": optionalNumber,
  "favourites?": optionalNumber,
  "source?": optionalString,
  "studios?": studios,
  "nextAiringEpisode?": nextAiringEpisode,
  "streamingEpisodes?": streamingEpisodes,
  "trailer?": trailer,
  "externalLinks?": externalLinks,
} as const;

export const mediaSchema = type(mediaDefinition);

const pageInfo = type({
  total: "number.integer >= 0",
  hasNextPage: "boolean",
});

const characterPerson = type({
  id: "number.integer",
  name: type({ full: "string" }),
  image: type({ medium: "string" }),
});

const characterEdge = type({
  role: "string",
  voiceActors: characterPerson
    .array()
    .or("null")
    .pipe((value) => value ?? []),
  node: characterPerson,
});

const staffEdge = type({
  role: "string",
  node: characterPerson,
});

const relationNode = type({
  id: "number.integer",
  title,
  coverImage: cover,
});

const relationEdge = type({
  relationType: "string",
  node: relationNode.or("null").pipe((value): RelationEdge["node"] => value ?? null),
});

const recommendationNode = type({
  mediaRecommendation: mediaSchema.or("null").pipe((value): Media | null => value ?? null),
});

const airingSchedule = type({
  episode: "number.integer",
  airingAt: "number.integer",
  "media?": mediaSchema.or("null").pipe((value): AiringScheduleNode["media"] => value ?? undefined),
});

const pageMedia = type({
  media: mediaSchema
    .or("null")
    .array()
    .or("null")
    .pipe((value) => value ?? []),
});

export const browseResponseSchema = type({
  Page: type({
    pageInfo,
    media: mediaSchema
      .or("null")
      .array()
      .or("null")
      .pipe((value) => value ?? []),
  }),
});

export const homeFeedResponseSchema = type({
  trending: pageMedia,
  popular: pageMedia,
  upcoming: pageMedia,
  alltimepopular: pageMedia,
  top100: pageMedia,
  airing: type({
    airingSchedules: airingSchedule
      .or("null")
      .array()
      .or("null")
      .pipe((value) => value ?? []),
  }),
});

const mediaWithSectionsDefinition = {
  ...mediaDefinition,
  characters: type({
    "edges?": characterEdge
      .or("null")
      .array()
      .or("null")
      .pipe((value) => value ?? []),
  })
    .or("null")
    .pipe((value) => value ?? { edges: [] }),
  staff: type({
    "edges?": staffEdge
      .or("null")
      .array()
      .or("null")
      .pipe((value) => value ?? []),
  })
    .or("null")
    .pipe((value) => value ?? { edges: [] }),
  relations: type({
    "edges?": relationEdge
      .or("null")
      .array()
      .or("null")
      .pipe((value) => value ?? []),
  })
    .or("null")
    .pipe((value) => value ?? { edges: [] }),
  recommendations: type({
    "nodes?": recommendationNode
      .or("null")
      .array()
      .or("null")
      .pipe((value) => value ?? []),
  })
    .or("null")
    .pipe((value) => value ?? { nodes: [] }),
  airingSchedule: type({
    "nodes?": airingSchedule
      .or("null")
      .array()
      .or("null")
      .pipe((value) => value ?? []),
  })
    .or("null")
    .pipe((value) => value ?? { nodes: [] }),
} as const;

export const animePageBatchResponseSchema = type({
  Media: type(mediaWithSectionsDefinition)
    .or("null")
    .pipe((value) => value ?? null),
});

export const airingDayResponseSchema = type({
  Page: type({
    pageInfo: type({ hasNextPage: "boolean" }),
    airingSchedules: airingSchedule
      .or("null")
      .array()
      .or("null")
      .pipe((value) => value ?? []),
  }),
});

export function parseAniList<T>(schema: (data: unknown) => T | type.errors, value: unknown): T {
  const result = schema(value);
  if (result instanceof type.errors) {
    throw new AniListError("AniList returned an unexpected response shape", "graphql");
  }
  return result;
}

export type BrowseResponse = typeof browseResponseSchema.infer;
export type HomeFeedResponse = typeof homeFeedResponseSchema.infer;
export type AnimePageBatchResponse = typeof animePageBatchResponseSchema.infer;
export type AiringDayResponse = typeof airingDayResponseSchema.infer;
