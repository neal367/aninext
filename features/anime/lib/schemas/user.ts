import "@/lib/arktype.config";
import { type } from "arktype";

import { compact } from "../anime-nodes";
import { mediaSchema } from "./media";
import {
  cover,
  fuzzyDate,
  mediaFormat,
  mediaStatus,
  mediaType,
  optionalNumber,
  optionalString,
  pageInfo,
  searchPerson,
  searchStudio,
  title,
} from "./shared";

import type {
  MediaListStatus,
  UserListEntry,
  UserListGroup,
  UserStatsInsights,
} from "../../types/anime";

const MEDIA_LIST_STATUSES: readonly string[] = [
  "CURRENT",
  "PLANNING",
  "COMPLETED",
  "DROPPED",
  "PAUSED",
  "REPEATING",
];

export const mediaListStatus = type("string").pipe((value): MediaListStatus => {
  return MEDIA_LIST_STATUSES.includes(value) ? (value as MediaListStatus) : "CURRENT";
});

export const userStatusStat = type({
  status: "string",
  count: "number.integer >= 0",
});

export const userReleaseYearStat = type({
  releaseYear: "number.integer",
  count: "number.integer >= 0",
});

export const userStatsInsights = type({
  activityHistory: type({
    date: "number.integer",
    amount: "number.integer >= 0",
    level: "number.integer >= 0",
  })
    .or("null")
    .array()
    .or("null")
    .pipe((value) => compact(value)),
  favouredGenres: type({
    genre: "string",
    amount: "number.integer >= 0",
  })
    .or("null")
    .array()
    .or("null")
    .pipe((value) => compact(value)),
  favouredTags: type({
    tag: type({ id: "number.integer", name: "string" }),
    amount: "number.integer >= 0",
  })
    .or("null")
    .array()
    .or("null")
    .pipe((value) => compact(value)),
  favouredActors: type({
    staff: searchPerson,
    amount: "number.integer >= 0",
  })
    .or("null")
    .array()
    .or("null")
    .pipe((value) => compact(value)),
  favouredStaff: type({
    staff: searchPerson,
    amount: "number.integer >= 0",
  })
    .or("null")
    .array()
    .or("null")
    .pipe((value) => compact(value)),
  favouredStudios: type({
    studio: searchStudio,
    amount: "number.integer >= 0",
  })
    .or("null")
    .array()
    .or("null")
    .pipe((value) => compact(value)),
})
  .or("null")
  .pipe((value): UserStatsInsights | null =>
    value
      ? {
          activityHistory: value.activityHistory,
          favouredGenres: value.favouredGenres.map((entry) => ({
            value: entry.genre,
            amount: entry.amount,
          })),
          favouredTags: value.favouredTags.map((entry) => ({
            value: entry.tag,
            amount: entry.amount,
          })),
          favouredActors: value.favouredActors.map((entry) => ({
            value: entry.staff,
            amount: entry.amount,
          })),
          favouredStaff: value.favouredStaff.map((entry) => ({
            value: entry.staff,
            amount: entry.amount,
          })),
          favouredStudios: value.favouredStudios.map((entry) => ({
            value: entry.studio,
            amount: entry.amount,
          })),
        }
      : null,
  );

export const userStats = type({
  count: "number.integer >= 0",
  meanScore: type("number | null").pipe((value) => value ?? 0),
  "minutesWatched?": optionalNumber,
  "episodesWatched?": optionalNumber,
  "chaptersRead?": optionalNumber,
  "volumesRead?": optionalNumber,
  "statuses?": userStatusStat.or("null").array().or("null"),
  "releaseYears?": userReleaseYearStat.or("null").array().or("null"),
});

export const favouriteMedia = type({
  "nodes?": mediaSchema
    .or("null")
    .array()
    .or("null")
    .pipe((value) => compact(value)),
})
  .or("null")
  .pipe((value) => value ?? { nodes: [] });

export const favouritePeople = type({
  "nodes?": searchPerson
    .or("null")
    .array()
    .or("null")
    .pipe((value) => compact(value)),
})
  .or("null")
  .pipe((value) => value ?? { nodes: [] });

export const favouriteStudios = type({
  "nodes?": searchStudio
    .or("null")
    .array()
    .or("null")
    .pipe((value) => compact(value)),
})
  .or("null")
  .pipe((value) => value ?? { nodes: [] });

export const userProfile = type({
  id: "number.integer",
  name: "string",
  "about?": optionalString,
  avatar: type({
    "large?": optionalString,
    "medium?": optionalString,
  })
    .or("null")
    .pipe((value) => value ?? {}),
  "bannerImage?": optionalString,
  "createdAt?": optionalNumber,
  "siteUrl?": optionalString,
  statistics: type({
    anime: userStats,
    manga: userStats,
  }),
  favourites: type({
    anime: favouriteMedia,
    manga: favouriteMedia,
    characters: favouritePeople,
    staff: favouritePeople,
    studios: favouriteStudios,
  }),
  "stats?": userStatsInsights,
});

export const userListMedia = type({
  id: "number.integer",
  "type?": mediaType,
  title,
  coverImage: cover,
  "format?": mediaFormat,
  "status?": mediaStatus,
  "episodes?": optionalNumber,
  "chapters?": optionalNumber,
  "volumes?": optionalNumber,
  "averageScore?": optionalNumber,
});

export const userListEntry = type({
  id: "number.integer",
  status: mediaListStatus,
  progress: "number.integer >= 0",
  "progressVolumes?": optionalNumber,
  "score?": optionalNumber,
  "updatedAt?": optionalNumber,
  "notes?": optionalString,
  "repeat?": optionalNumber,
  "priority?": optionalNumber,
  "startedAt?": fuzzyDate,
  "completedAt?": fuzzyDate,
  media: userListMedia.or("null").pipe((value): UserListEntry["media"] => value ?? undefined),
});

const userListPageSchema = type({
  pageInfo,
  mediaList: userListEntry
    .or("null")
    .array()
    .or("null")
    .pipe((value): UserListEntry[] => compact(value)),
});

export const userListResponseSchema = type({
  Page: userListPageSchema,
});

export const userInsightsBucket = type({
  "statuses?": userStatusStat
    .or("null")
    .array()
    .or("null")
    .pipe((value) => value ?? []),
  "releaseYears?": userReleaseYearStat
    .or("null")
    .array()
    .or("null")
    .pipe((value) => value ?? []),
});

export const userStatsInsightsResponseSchema = type({
  User: type({ stats: userStatsInsights })
    .or("null")
    .pipe((value) => value ?? null),
});

// One profile request carries both the status/year buckets and the aggregate
// `stats` block. They used to be two separate heavy queries on the same User.
export const userInsightsResponseSchema = type({
  User: type({
    statistics: type({
      anime: userInsightsBucket,
      manga: userInsightsBucket,
    }),
    "stats?": userStatsInsights,
  })
    .or("null")
    .pipe((value) => value ?? null),
});

export const userIdResponseSchema = type({
  User: type({ id: "number.integer", name: "string" })
    .or("null")
    .pipe((value) => value ?? null),
});

export const mediaListGroup = type({
  name: "string",
  isCustomList: "boolean",
  "status?": optionalString,
  entries: userListEntry
    .or("null")
    .array()
    .or("null")
    .pipe((value): UserListEntry[] => compact(value)),
});

const mediaListCollection = type({
  "hasNextChunk?": type("boolean | null").pipe((value) => value ?? false),
  lists: mediaListGroup
    .or("null")
    .array()
    .or("null")
    .pipe((value): UserListGroup[] => compact(value)),
});

const mediaListCollectionField = mediaListCollection.or("null").pipe((value) => value ?? null);

// One profile request carries identity, statistics, insights, and favourites.
export const userProfileResponseSchema = type({
  User: userProfile.or("null").pipe((value) => value ?? null),
});

export const mediaListCollectionResponseSchema = type({
  MediaListCollection: mediaListCollectionField,
});

export const mediaListCollectionBatchResponseSchema = type({
  anime: mediaListCollectionField,
  manga: mediaListCollectionField,
});

// The profile list section fetches its paginated status page together with
// chunk 1 of both custom-list collections; extra chunks are fetched only when
// `hasNextChunk` says a large account needs them.
export const userListBundleResponseSchema = type({
  Page: userListPageSchema,
  "anime?": mediaListCollectionField,
  "manga?": mediaListCollectionField,
});

export const userFavouritesPageResponseSchema = type({
  User: type({
    favourites: type({
      anime: type({
        "pageInfo?": pageInfo,
        "nodes?": mediaSchema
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
      manga: type({
        "pageInfo?": pageInfo,
        "nodes?": mediaSchema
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
      characters: type({
        "pageInfo?": pageInfo,
        "nodes?": searchPerson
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
      staff: type({
        "pageInfo?": pageInfo,
        "nodes?": searchPerson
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
      studios: type({
        "pageInfo?": pageInfo,
        "nodes?": searchStudio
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
    }),
  })
    .or("null")
    .pipe((value) => value ?? null),
});
