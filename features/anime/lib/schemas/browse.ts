import { type } from "arktype";

import { compact } from "../anime-nodes";
import { activityUser, reviewConnection, reviews } from "./community";
import { airingSchedule } from "./detail";
import { mediaSchema } from "./media";
import { pageInfo } from "./shared";
import { userListMedia } from "./user";

import type { RecommendationPair, Studio } from "../../types/anime";

export const pageMedia = type({
  media: mediaSchema
    .or("null")
    .array()
    .or("null")
    .pipe((value) => value ?? []),
});

export const seasonRankingsResponseSchema = type({
  rated: pageMedia,
  popular: pageMedia,
  upcoming: pageMedia,
});

export const recommendationPair = type({
  id: "number.integer",
  rating: "number",
  "user?": activityUser,
  media: userListMedia,
  mediaRecommendation: userListMedia,
});

export const recommendationsResponseSchema = type({
  Page: type({
    pageInfo,
    recommendations: recommendationPair
      .or("null")
      .array()
      .or("null")
      .pipe((value): RecommendationPair[] => compact(value)),
  }),
});

export const countryLandingResponseSchema = type({ anime: pageMedia, manga: pageMedia });

export const formatLandingResponseSchema = type({ anime: pageMedia, manga: pageMedia });

export const sourceLandingResponseSchema = type({ anime: pageMedia, manga: pageMedia });

export const genreLandingResponseSchema = type({
  anime: pageMedia,
  manga: pageMedia,
});

export const browseByStudioResponseSchema = type({
  Studio: type({
    id: "number.integer",
    name: "string",
    media: type({
      pageInfo,
      nodes: mediaSchema
        .or("null")
        .array()
        .or("null")
        .pipe((value) => compact(value)),
    }),
  })
    .or("null")
    .pipe((value) => value ?? null),
});

export const browseByCharacterResponseSchema = type({
  Character: type({
    id: "number.integer",
    name: type({ full: "string" }),
    media: type({
      pageInfo,
      nodes: mediaSchema
        .or("null")
        .array()
        .or("null")
        .pipe((value) => compact(value)),
    }),
  })
    .or("null")
    .pipe((value) => value ?? null),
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
  mangaTrending: pageMedia,
  reviews: type({
    reviews: reviewConnection,
  }),
  airing: type({
    airingSchedules: airingSchedule
      .or("null")
      .array()
      .or("null")
      .pipe((value) => value ?? []),
  }),
});
