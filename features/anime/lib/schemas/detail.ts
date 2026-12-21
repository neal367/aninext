import "@/lib/arktype.config";
import { type } from "arktype";

import { compact } from "../anime-nodes";
import { review, reviews } from "./community";
import {
  externalLinks,
  mediaDefinition,
  mediaSchema,
  nextAiringEpisode,
  streamingEpisodes,
} from "./media";
import { characterEdge, staffEdge } from "./people";
import {
  cover,
  fuzzyDate,
  mediaFormat,
  mediaStatus,
  optionalNumber,
  optionalString,
  pageInfo,
  title,
} from "./shared";

import type {
  AiringCalendarItem,
  AiringScheduleNode,
  Media,
  RecommendationNode,
  RelationEdge,
} from "../../types/anime";

export const relationNode = type({
  id: "number.integer",
  title,
  coverImage: cover,
  "type?": optionalString,
  "siteUrl?": optionalString,
  "format?": mediaFormat,
  "seasonYear?": optionalNumber,
  "episodes?": optionalNumber,
  "chapters?": optionalNumber,
  "volumes?": optionalNumber,
  "status?": mediaStatus,
  "averageScore?": optionalNumber,
  "startDate?": fuzzyDate,
});

export const relationEdge = type({
  relationType: "string",
  node: relationNode.or("null").pipe((value): RelationEdge["node"] => value ?? null),
});

const franchiseRelations = type({
  "edges?": relationEdge
    .or("null")
    .array()
    .or("null")
    .pipe((value) => compact(value)),
})
  .or("null")
  .pipe((value): { edges: RelationEdge[] } => ({ edges: value?.edges ?? [] }));

const franchiseMedia = type({
  ...mediaDefinition,
  relations: franchiseRelations,
});

export const franchiseResponseSchema = type({
  Media: franchiseMedia.or("null").pipe((value) => value ?? null),
});

export const franchiseBatchResponseSchema = type({
  Page: type({
    media: franchiseMedia
      .or("null")
      .array()
      .or("null")
      .pipe((value) => compact(value)),
  }),
});

export const recommendationNode = type({
  mediaRecommendation: mediaSchema.or("null").pipe((value): Media | null => value ?? null),
  "rating?": optionalNumber,
  "user?": type({ id: "number.integer", name: "string" })
    .or("null")
    .pipe((value): RecommendationNode["user"] => value ?? undefined),
});

export const airingSchedule = type({
  episode: "number.integer",
  airingAt: "number.integer",
  "media?": mediaSchema.or("null").pipe((value): AiringScheduleNode["media"] => value ?? undefined),
});

export const animeCalendarMedia = type({
  id: "number.integer",
  title,
  coverImage: cover,
  genres: type("string[] | null").pipe((value) => value ?? []),
  airingSchedule: type({
    "nodes?": airingSchedule
      .or("null")
      .array()
      .or("null")
      .pipe((value) => value ?? []),
  })
    .or("null")
    .pipe((value) => value ?? { nodes: [] }),
});

export const animeCalendarResponseSchema = type({
  Media: animeCalendarMedia.or("null").pipe((value) => value ?? null),
});

export const mediaConnectionsDefinition = {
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
  reviews,
} as const;

export const mediaWithSectionsDefinition = {
  ...mediaDefinition,
  ...mediaConnectionsDefinition,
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

export const mediaHeaderResponseSchema = type({
  Media: mediaSchema.or("null").pipe((value) => value ?? null),
});

export const mangaWithSectionsDefinition = {
  ...mediaDefinition,
  ...mediaConnectionsDefinition,
} as const;

export const mangaPageBatchResponseSchema = type({
  Media: type(mangaWithSectionsDefinition)
    .or("null")
    .pipe((value) => value ?? null),
});

const airingDayPage = type({
  pageInfo: type({ hasNextPage: "boolean" }),
  airingSchedules: airingSchedule
    .or("null")
    .array()
    .or("null")
    .pipe((value) => value ?? []),
});

export const airingDayResponseSchema = type({
  Page: airingDayPage,
});

export const airingDayBatchResponseSchema = type({
  p0: airingDayPage,
  p1: airingDayPage,
  p2: airingDayPage,
});

export const airingDayPairBatchResponseSchema = type({
  p0: airingDayPage,
  p1: airingDayPage,
});

const airingCountPage = type({
  pageInfo: type({ hasNextPage: "boolean" }),
  airingSchedules: type({
    airingAt: "number.integer",
    "media?": type({
      genres: type("string[] | null").pipe((value) => value ?? []),
    })
      .or("null")
      .pipe((value) => value ?? undefined),
  })
    .or("null")
    .array()
    .or("null")
    .pipe((value) => value ?? []),
});

export const airingWeekCountsBatchResponseSchema = type({
  p0: airingCountPage,
  p1: airingCountPage,
  p2: airingCountPage,
});

export const airingWeekCountsPageResponseSchema = type({
  Page: airingCountPage,
});

const airingCalendarPage = type({
  pageInfo: type({ hasNextPage: "boolean" }),
  airingSchedules: type({
    episode: "number.integer",
    airingAt: "number.integer",
    "media?": type({
      id: "number.integer",
      title,
      "genres?": type("string[] | null").pipe((value) => value ?? []),
    })
      .or("null")
      .pipe((value): AiringCalendarItem["media"] => value ?? undefined),
  })
    .or("null")
    .array()
    .or("null")
    .pipe((value) => value ?? []),
});

export const airingCalendarBatchResponseSchema = type({
  p0: airingCalendarPage,
  p1: airingCalendarPage,
  p2: airingCalendarPage,
});

export const airingCalendarPageResponseSchema = type({
  Page: airingCalendarPage,
});

export const mediaReviewsResponseSchema = type({
  media: mediaSchema.or("null").pipe((value) => value ?? null),
  Page: type({
    pageInfo,
    reviews: review
      .or("null")
      .array()
      .or("null")
      .pipe((value) => compact(value)),
  }),
});

export const mediaCastResponseSchema = type({
  Media: type({
    ...mediaDefinition,
    characters: type({
      "pageInfo?": pageInfo,
      "edges?": characterEdge
        .or("null")
        .array()
        .or("null")
        .pipe((value) => compact(value)),
    })
      .or("null")
      .pipe((value) => ({
        pageInfo: value?.pageInfo ?? { total: 0, hasNextPage: false },
        edges: value?.edges ?? [],
      })),
  })
    .or("null")
    .pipe((value) => value ?? null),
});

export const mediaEpisodesResponseSchema = type({
  Media: type({
    id: "number.integer",
    title,
    coverImage: cover,
    "bannerImage?": optionalString,
    "status?": mediaStatus,
    "episodes?": optionalNumber,
    "nextAiringEpisode?": nextAiringEpisode,
    streamingEpisodes,
    "externalLinks?": externalLinks,
    airingSchedule: type({
      "pageInfo?": pageInfo,
      "nodes?": airingSchedule
        .or("null")
        .array()
        .or("null")
        .pipe((value) => compact(value)),
    })
      .or("null")
      .pipe((value) => ({
        pageInfo: value?.pageInfo ?? { total: 0, hasNextPage: false },
        nodes: value?.nodes ?? [],
      })),
  })
    .or("null")
    .pipe((value) => value ?? null),
});
