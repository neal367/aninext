import "@/lib/arktype.config";
import { type } from "arktype";

import {
  cover,
  fuzzyDate,
  mediaCountry,
  mediaFormat,
  mediaSeason,
  mediaStatus,
  mediaType,
  optionalBoolean,
  optionalNumber,
  optionalString,
  studios,
  title,
} from "./shared";

import type {
  AiringProgressionPoint,
  MediaExternalLink,
  MediaRank,
  MediaStats,
  MediaTag,
  MediaTrend,
  StreamingEpisode,
  Trailer,
} from "../../types/anime";

export const nextAiringEpisode = type({
  episode: "number.integer",
  airingAt: "number.integer",
  timeUntilAiring: "number.integer",
})
  .or("null")
  .pipe((value) => value ?? undefined);

export const streamingEpisode = type({
  "id?": optionalNumber,
  "title?": optionalString,
  "thumbnail?": optionalString,
  "url?": optionalString,
  "site?": optionalString,
});

export const streamingEpisodes = streamingEpisode
  .array()
  .or("null")
  .pipe((value): StreamingEpisode[] | undefined => value ?? undefined);

export const trailer = type({
  "id?": optionalString,
  "site?": optionalString,
  "thumbnail?": optionalString,
})
  .or("null")
  .pipe((value): Trailer | undefined => value ?? undefined);

export const externalLink = type({
  url: "string",
  site: "string",
  "type?": optionalString,
  "icon?": optionalString,
  "color?": optionalString,
});

export const externalLinks = externalLink
  .array()
  .or("null")
  .pipe((value): MediaExternalLink[] | undefined => value ?? undefined);

export const mediaTag = type({
  id: "number.integer",
  name: "string",
  "description?": optionalString,
  "category?": optionalString,
  "rank?": optionalNumber,
  "isGeneralSpoiler?": optionalBoolean,
  "isMediaSpoiler?": optionalBoolean,
  "isAdult?": optionalBoolean,
});

export const mediaTags = mediaTag
  .array()
  .or("null")
  .pipe((value): MediaTag[] | undefined => value ?? undefined);

export const mediaRank = type({
  rank: "number.integer",
  type: "string",
  format: mediaFormat,
  "year?": optionalNumber,
  "season?": mediaSeason,
  "allTime?": optionalBoolean,
  "context?": optionalString,
});

export const mediaRankings = mediaRank
  .array()
  .or("null")
  .pipe((value): MediaRank[] | undefined => value ?? undefined);

export const scoreDistribution = type({
  score: "number.integer",
  amount: "number.integer",
});

export const statusDistribution = type({
  status: "string",
  amount: "number.integer",
});

export const airingProgressionPoint = type({
  episode: "number",
  score: "number",
});

export const mediaStats = type({
  scoreDistribution: scoreDistribution
    .array()
    .or("null")
    .pipe((value) => value ?? []),
  statusDistribution: statusDistribution
    .array()
    .or("null")
    .pipe((value) => value ?? []),
  // Optional key: manga queries never select it, anime-only data.
  "airingProgression?": airingProgressionPoint
    .array()
    .or("null")
    .pipe((value): AiringProgressionPoint[] => value ?? []),
})
  .or("null")
  .pipe((value): MediaStats | undefined =>
    value ? { ...value, airingProgression: value.airingProgression ?? [] } : undefined,
  );

export const mediaTrend = type({
  date: "number.integer",
  trending: "number.integer",
  "averageScore?": optionalNumber,
  "popularity?": optionalNumber,
});

export const mediaTrends = type({
  "nodes?": mediaTrend
    .array()
    .or("null")
    .pipe((value) => value ?? []),
})
  .or("null")
  .pipe((value): MediaTrend[] | undefined => value?.nodes);

export const mediaDefinition = {
  id: "number.integer",
  "type?": mediaType,
  "idMal?": optionalNumber,
  title,
  coverImage: cover,
  "bannerImage?": optionalString,
  "description?": optionalString,
  "format?": mediaFormat,
  "status?": mediaStatus,
  "episodes?": optionalNumber,
  "duration?": optionalNumber,
  "chapters?": optionalNumber,
  "volumes?": optionalNumber,
  "season?": mediaSeason,
  "seasonYear?": optionalNumber,
  "startDate?": fuzzyDate,
  "endDate?": fuzzyDate,
  "countryOfOrigin?": mediaCountry,
  genres: type("string[] | null").pipe((value) => value ?? []),
  "averageScore?": optionalNumber,
  "meanScore?": optionalNumber,
  "weightedScore?": optionalNumber,
  "isLicensed?": optionalBoolean,
  "popularity?": optionalNumber,
  "favourites?": optionalNumber,
  "source?": optionalString,
  "studios?": studios,
  "nextAiringEpisode?": nextAiringEpisode,
  "streamingEpisodes?": streamingEpisodes,
  "trailer?": trailer,
  "externalLinks?": externalLinks,
  "tags?": mediaTags,
  "stats?": mediaStats,
  "rankings?": mediaRankings,
  "synonyms?": type("string[] | null").pipe((value) => value ?? undefined),
  "trends?": mediaTrends,
} as const;

export const mediaSchema = type(mediaDefinition);
