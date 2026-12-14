import "./arktype.config";
import { type } from "arktype";

import { AniListError } from "@/lib/anilist-errors";

import { compact } from "./anime-nodes";
import { FILTER_FORMATS, FILTER_STATUSES } from "./filter-core";
import { SEASONS } from "./season";

import type {
  ActivityUser,
  AiringProgressionPoint,
  AiringScheduleNode,
  CharacterEdge,
  CharacterRoleEdge,
  FuzzyDate,
  HeightInfo,
  HeightValue,
  ActivityItem,
  Media,
  MediaCountry,
  MediaExternalLink,
  MediaFormat,
  MediaListStatus,
  MediaRank,
  MediaSeason,
  MediaStats,
  MediaStatus,
  MediaTag,
  MediaTrend,
  MediaType,
  RecommendationNode,
  RecommendationPair,
  RelationEdge,
  Review,
  SearchUser,
  StaffLanguage,
  StaffRoleEdge,
  StaffVoiceEdge,
  StreamingEpisode,
  Studio,
  StudioMediaEdge,
  ThreadCategory,
  ThreadCommentItem,
  ThreadCommentReply,
  ThreadDetail,
  ThreadSummary,
  Trailer,
  UserListEntry,
  UserListMedia,
  UserListGroup,
  UserStatsInsights,
  VoiceActorCredit,
} from "@/features/anime/types/anime";

const optionalString = type("string | null").pipe((value) => value ?? undefined);
const optionalNumber = type("number | null").pipe((value) => value ?? undefined);
const optionalBoolean = type("boolean | null").pipe((value) => value ?? undefined);

const pageInfo = type({
  total: "number.integer >= 0",
  hasNextPage: "boolean",
});

// Manga entries share the Media object but add MANGA/NOVEL/ONE_SHOT formats.
// The browse filter whitelist stays anime-only; this one validates responses.
const MEDIA_FORMATS: readonly string[] = [...FILTER_FORMATS, "MANGA", "NOVEL", "ONE_SHOT"];

const mediaType = type("string | null").pipe((value): MediaType | undefined => {
  if (value === null) return undefined;
  return value === "ANIME" || value === "MANGA" ? value : undefined;
});

const mediaCountry = type("string | null").pipe((value): MediaCountry | undefined => {
  if (value === null) return undefined;
  return value === "JP" || value === "KR" || value === "CN" || value === "TW" ? value : undefined;
});

const mediaFormat = type("string | null").pipe((value): MediaFormat | undefined => {
  if (value === null) return undefined;
  return MEDIA_FORMATS.includes(value) ? (value as MediaFormat) : undefined;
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

const mediaTag = type({
  id: "number.integer",
  name: "string",
  "description?": optionalString,
  "category?": optionalString,
  "rank?": optionalNumber,
  "isGeneralSpoiler?": optionalBoolean,
  "isMediaSpoiler?": optionalBoolean,
  "isAdult?": optionalBoolean,
});

const mediaTags = mediaTag
  .array()
  .or("null")
  .pipe((value): MediaTag[] | undefined => value ?? undefined);

const mediaRank = type({
  rank: "number.integer",
  type: "string",
  format: mediaFormat,
  "year?": optionalNumber,
  "season?": mediaSeason,
  "allTime?": optionalBoolean,
  "context?": optionalString,
});

const mediaRankings = mediaRank
  .array()
  .or("null")
  .pipe((value): MediaRank[] | undefined => value ?? undefined);

const scoreDistribution = type({
  score: "number.integer",
  amount: "number.integer",
});

const statusDistribution = type({
  status: "string",
  amount: "number.integer",
});

const airingProgressionPoint = type({
  episode: "number",
  score: "number",
});

const mediaStats = type({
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

const mediaTrend = type({
  date: "number.integer",
  trending: "number.integer",
  "averageScore?": optionalNumber,
  "popularity?": optionalNumber,
});

const mediaTrends = type({
  "nodes?": mediaTrend
    .array()
    .or("null")
    .pipe((value) => value ?? []),
})
  .or("null")
  .pipe((value): MediaTrend[] | undefined => value?.nodes);

const reviewUser = type({
  "id?": optionalNumber,
  name: "string",
  "avatar?": type({ "medium?": optionalString })
    .or("null")
    .pipe((value): Review["user"]["avatar"] => value ?? undefined),
});

const reviewMedia = type({
  id: "number.integer",
  "type?": mediaType,
  title,
  coverImage: cover,
});

const review = type({
  id: "number.integer",
  "summary?": optionalString,
  "body?": optionalString,
  "rating?": optionalNumber,
  "ratingAmount?": optionalNumber,
  "score?": optionalNumber,
  "createdAt?": optionalNumber,
  "updatedAt?": optionalNumber,
  "siteUrl?": optionalString,
  user: reviewUser,
  "media?": reviewMedia.or("null").pipe((value): Review["media"] => value ?? undefined),
});

const reviews = type({
  "nodes?": review
    .or("null")
    .array()
    .or("null")
    .pipe((value): Review[] => compact(value)),
})
  .or("null")
  .pipe((value): { nodes: Review[] } => ({ nodes: value?.nodes ?? [] }));

const tagOption = type({
  name: "string",
  "category?": optionalString,
  "isAdult?": optionalBoolean,
});

const externalLinkSource = type({
  id: "number.integer",
  site: "string",
  "type?": optionalString,
});

export const externalLinkSourcesResponseSchema = type({
  ExternalLinkSourceCollection: externalLinkSource
    .or("null")
    .array()
    .or("null")
    .pipe((value) => compact(value)),
});

export const tagCollectionResponseSchema = type({
  MediaTagCollection: tagOption
    .or("null")
    .array()
    .or("null")
    .pipe((value) => compact(value)),
});

export const sitemapIdsResponseSchema = type({
  Page: type({
    media: type({ id: "number.integer" })
      .or("null")
      .array()
      .or("null")
      .pipe((value) => compact(value)),
  }),
});

const searchPerson = type({
  id: "number.integer",
  name: type({ full: "string", "native?": optionalString }),
  image: type({ "medium?": optionalString, "large?": optionalString })
    .or("null")
    .pipe((value) => value ?? {}),
  "favourites?": optionalNumber,
});

const searchStudio = type({
  id: "number.integer",
  name: "string",
  isAnimationStudio: "boolean",
  "favourites?": optionalNumber,
});

const heightValue = type({
  "metric?": optionalNumber,
  "imperial?": optionalString,
})
  .or("null")
  .pipe((value): HeightValue | undefined => value ?? undefined);

const heightInfo = type({
  "initial?": heightValue,
  "min?": heightValue,
  "max?": heightValue,
})
  .or("null")
  .pipe((value): HeightInfo | undefined => value ?? undefined);

const fuzzyDate = type({
  "year?": optionalNumber,
  "month?": optionalNumber,
  "day?": optionalNumber,
})
  .or("null")
  .pipe((value): FuzzyDate | undefined => value ?? undefined);

const entityMedia = type({
  id: "number.integer",
  "type?": optionalString,
  title,
  coverImage: cover,
  "format?": mediaFormat,
  "seasonYear?": optionalNumber,
  "averageScore?": optionalNumber,
});

const entityPerson = type({
  id: "number.integer",
  name: type({ full: "string" }),
});

const staffRoleEdge = type({
  staffRole: "string",
  node: entityMedia,
});

const staffVoiceEdge = type({
  characters: entityPerson
    .array()
    .or("null")
    .pipe((value) => value ?? []),
  node: entityMedia,
});

const staffMediaConnection = type({
  "edges?": staffRoleEdge
    .or("null")
    .array()
    .or("null")
    .pipe((value): StaffRoleEdge[] => compact(value)),
})
  .or("null")
  .pipe((value): { edges: StaffRoleEdge[] } => ({ edges: value?.edges ?? [] }));

const characterMediaConnection = type({
  "edges?": staffVoiceEdge
    .or("null")
    .array()
    .or("null")
    .pipe((value): StaffVoiceEdge[] => compact(value)),
})
  .or("null")
  .pipe((value): { edges: StaffVoiceEdge[] } => ({ edges: value?.edges ?? [] }));

const staffProfile = type({
  id: "number.integer",
  name: type({ full: "string", "native?": optionalString }),
  image: type({ "large?": optionalString, "medium?": optionalString }),
  "description?": optionalString,
  "language?": optionalString,
  "primaryOccupations?": type("string[] | null").pipe((value) => value ?? undefined),
  "gender?": optionalString,
  "dateOfBirth?": fuzzyDate,
  "dateOfDeath?": fuzzyDate,
  "age?": optionalNumber,
  "yearsActive?": type("number[] | null").pipe((value) => value ?? undefined),
  "homeTown?": optionalString,
  "bloodType?": optionalString,
  "height?": heightInfo,
  "favourites?": optionalNumber,
  "siteUrl?": optionalString,
  staffMedia: staffMediaConnection,
  characterMedia: characterMediaConnection,
});

const characterRoleEdge = type({
  characterRole: "string",
  voiceActors: entityPerson
    .array()
    .or("null")
    .pipe((value) => value ?? []),
  voiceActorsEnglish: entityPerson
    .array()
    .or("null")
    .pipe((value) => value ?? []),
  node: entityMedia,
});

const characterMedia = type({
  "edges?": characterRoleEdge
    .or("null")
    .array()
    .or("null")
    .pipe((value): CharacterRoleEdge[] => compact(value)),
})
  .or("null")
  .pipe((value): { edges: CharacterRoleEdge[] } => ({ edges: value?.edges ?? [] }));

const characterProfile = type({
  id: "number.integer",
  name: type({
    full: "string",
    "native?": optionalString,
    "alternative?": type("string[] | null").pipe((value) => value ?? undefined),
  }),
  image: type({ "large?": optionalString, "medium?": optionalString }),
  "description?": optionalString,
  "gender?": optionalString,
  "dateOfBirth?": fuzzyDate,
  "age?": optionalString,
  "bloodType?": optionalString,
  "height?": heightInfo,
  "favourites?": optionalNumber,
  "siteUrl?": optionalString,
  media: characterMedia,
});

const studioMediaEdge = type({
  isMainStudio: "boolean",
  node: entityMedia,
});

const studioMedia = type({
  "pageInfo?": pageInfo,
  "edges?": studioMediaEdge
    .or("null")
    .array()
    .or("null")
    .pipe((value): StudioMediaEdge[] => compact(value)),
})
  .or("null")
  .pipe(
    (value): { pageInfo: { total: number; hasNextPage: boolean }; edges: StudioMediaEdge[] } => ({
      pageInfo: value?.pageInfo ?? { total: 0, hasNextPage: false },
      edges: value?.edges ?? [],
    }),
  );

const studioProfile = type({
  id: "number.integer",
  name: "string",
  isAnimationStudio: "boolean",
  "favourites?": optionalNumber,
  "siteUrl?": optionalString,
  media: studioMedia,
});

export const staffProfileResponseSchema = type({
  Staff: staffProfile.or("null"),
});

export const characterProfileResponseSchema = type({
  Character: characterProfile.or("null"),
});

export const studioProfileResponseSchema = type({
  Studio: studioProfile.or("null"),
});

const mediaDefinition = {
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

const MEDIA_LIST_STATUSES: readonly string[] = [
  "CURRENT",
  "PLANNING",
  "COMPLETED",
  "DROPPED",
  "PAUSED",
  "REPEATING",
];

const mediaListStatus = type("string").pipe((value): MediaListStatus => {
  return MEDIA_LIST_STATUSES.includes(value) ? (value as MediaListStatus) : "CURRENT";
});

const userStats = type({
  count: "number.integer >= 0",
  meanScore: type("number | null").pipe((value) => value ?? 0),
  "minutesWatched?": optionalNumber,
  "episodesWatched?": optionalNumber,
  "chaptersRead?": optionalNumber,
  "volumesRead?": optionalNumber,
});

const favouriteMedia = type({
  "nodes?": mediaSchema
    .or("null")
    .array()
    .or("null")
    .pipe((value) => compact(value)),
})
  .or("null")
  .pipe((value) => value ?? { nodes: [] });

const favouritePeople = type({
  "nodes?": searchPerson
    .or("null")
    .array()
    .or("null")
    .pipe((value) => compact(value)),
})
  .or("null")
  .pipe((value) => value ?? { nodes: [] });

const favouriteStudios = type({
  "nodes?": searchStudio
    .or("null")
    .array()
    .or("null")
    .pipe((value) => compact(value)),
})
  .or("null")
  .pipe((value) => value ?? { nodes: [] });

const userProfile = type({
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
});

export const userProfileResponseSchema = type({
  User: userProfile.or("null").pipe((value) => value ?? null),
});

const userListMedia = type({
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

const userListEntry = type({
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

export const userListResponseSchema = type({
  Page: type({
    pageInfo,
    mediaList: userListEntry
      .or("null")
      .array()
      .or("null")
      .pipe((value): UserListEntry[] => compact(value)),
  }),
});

const userStatusStat = type({
  status: "string",
  count: "number.integer >= 0",
});

const userReleaseYearStat = type({
  releaseYear: "number.integer",
  count: "number.integer >= 0",
});

const userInsightsBucket = type({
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

export const userInsightsResponseSchema = type({
  User: type({
    statistics: type({
      anime: userInsightsBucket,
      manga: userInsightsBucket,
    }),
  })
    .or("null")
    .pipe((value) => value ?? null),
});

const userStatsInsights = type({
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

export const userStatsInsightsResponseSchema = type({
  User: type({ stats: userStatsInsights })
    .or("null")
    .pipe((value) => value ?? null),
});

const mediaListGroup = type({
  name: "string",
  isCustomList: "boolean",
  "status?": optionalString,
  entries: userListEntry
    .or("null")
    .array()
    .or("null")
    .pipe((value): UserListEntry[] => compact(value)),
});

export const mediaListCollectionResponseSchema = type({
  MediaListCollection: type({
    "hasNextChunk?": type("boolean | null").pipe((value) => value ?? false),
    lists: mediaListGroup
      .or("null")
      .array()
      .or("null")
      .pipe((value): UserListGroup[] => compact(value)),
  })
    .or("null")
    .pipe((value) => value ?? null),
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

const reviewConnection = review
  .or("null")
  .array()
  .or("null")
  .pipe((value): Review[] => compact(value));

const activityUser = type({
  "id?": optionalNumber,
  name: "string",
  "avatar?": type({ "medium?": optionalString })
    .or("null")
    .pipe((value): ActivityUser["avatar"] => value ?? undefined),
})
  .or("null")
  .pipe((value): ActivityUser => value ?? { name: "Unknown" });

// Inline fragments return disjoint field sets: text posts carry `text`,
// list updates carry `status`/`progress`/`media`. One object + pipe
// discriminates on presence (a union of two morphs won't precompile).
const activityItem = type({
  id: "number.integer",
  "text?": type("string | null").pipe((value) => value ?? undefined),
  "status?": optionalString,
  "progress?": optionalString,
  createdAt: "number.integer",
  likeCount: "number.integer >= 0",
  replyCount: "number.integer >= 0",
  "siteUrl?": optionalString,
  user: activityUser,
  "media?": userListMedia.or("null").pipe((value): UserListMedia | undefined => value ?? undefined),
}).pipe((value): ActivityItem => {
  const base = {
    id: value.id,
    createdAt: value.createdAt,
    likeCount: value.likeCount,
    replyCount: value.replyCount,
    siteUrl: value.siteUrl,
    user: value.user,
  };
  return value.text !== undefined
    ? { kind: "text", ...base, text: value.text }
    : {
        kind: "list",
        ...base,
        status: value.status ?? "",
        progress: value.progress ?? "",
        media: value.media,
      };
});

export const activityFeedResponseSchema = type({
  Page: type({
    pageInfo,
    activities: activityItem
      .or("null")
      .array()
      .or("null")
      .pipe((value) => compact(value)),
  }),
});

const threadCategory = type({ id: "number.integer", name: "string" });

const threadBase = {
  id: "number.integer",
  title: "string",
  replyCount: "number.integer >= 0",
  viewCount: "number.integer >= 0",
  likeCount: "number.integer >= 0",
  isSticky: "boolean",
  isLocked: "boolean",
  "repliedAt?": optionalNumber,
  "createdAt?": optionalNumber,
  "updatedAt?": optionalNumber,
  "siteUrl?": optionalString,
  user: activityUser,
  categories: threadCategory
    .or("null")
    .array()
    .or("null")
    .pipe((value): ThreadCategory[] => compact(value)),
  mediaCategories: userListMedia
    .or("null")
    .array()
    .or("null")
    .pipe((value): UserListMedia[] => compact(value)),
} as const;

const threadSummary = type(threadBase);

const threadDetail = type({
  ...threadBase,
  body: type("string | null").pipe((value) => value ?? ""),
});

export const threadsResponseSchema = type({
  Page: type({
    pageInfo,
    threads: threadSummary
      .or("null")
      .array()
      .or("null")
      .pipe((value): ThreadSummary[] => compact(value)),
  }),
});

// Child comments arrive as a raw Json blob with the same shape nested inside;
// only two levels are modelled — deeper nesting is intentionally dropped.
const threadCommentChild = type({
  id: "number.integer",
  comment: type("string | null").pipe((value) => value ?? ""),
  "createdAt?": optionalNumber,
  user: activityUser,
});

const threadComment = type({
  id: "number.integer",
  comment: type("string | null").pipe((value) => value ?? ""),
  "likeCount?": optionalNumber,
  "createdAt?": optionalNumber,
  "siteUrl?": optionalString,
  user: activityUser,
  "childComments?": threadCommentChild
    .or("null")
    .array()
    .or("null")
    .pipe((value): ThreadCommentReply[] => compact(value)),
}).pipe((value): ThreadCommentItem => ({
  id: value.id,
  comment: value.comment,
  likeCount: value.likeCount,
  createdAt: value.createdAt,
  siteUrl: value.siteUrl,
  user: value.user,
  replies: value.childComments ?? [],
}));

export const threadDetailResponseSchema = type({
  Thread: threadDetail.or("null").pipe((value): ThreadDetail | null => value ?? null),
  comments: type({
    pageInfo,
    threadComments: threadComment
      .or("null")
      .array()
      .or("null")
      .pipe((value): ThreadCommentItem[] => compact(value)),
  }),
});

export const reviewsIndexResponseSchema = type({
  Page: type({
    pageInfo,
    reviews: reviewConnection,
  }),
});

export const reviewResponseSchema = type({
  Page: type({
    reviews: reviewConnection,
  }),
});

const searchUser = type({
  id: "number.integer",
  name: "string",
  avatar: type({ "medium?": optionalString, "large?": optionalString })
    .or("null")
    .pipe((value) => value ?? {}),
  "statistics?": type({
    "anime?": type({ "count?": optionalNumber, "minutesWatched?": optionalNumber })
      .or("null")
      .pipe((value) => value ?? undefined),
    "manga?": type({ "count?": optionalNumber, "chaptersRead?": optionalNumber })
      .or("null")
      .pipe((value) => value ?? undefined),
  })
    .or("null")
    .pipe((value) => value ?? undefined),
}).pipe((value): SearchUser => ({
  id: value.id,
  name: value.name,
  avatar: value.avatar,
  animeCount: value.statistics?.anime?.count,
  minutesWatched: value.statistics?.anime?.minutesWatched,
  chaptersRead: value.statistics?.manga?.chaptersRead,
}));

export const globalSearchResponseSchema = type({
  anime: type({
    media: mediaSchema
      .or("null")
      .array()
      .or("null")
      .pipe((value) => value ?? []),
  }),
  manga: type({
    media: mediaSchema
      .or("null")
      .array()
      .or("null")
      .pipe((value) => value ?? []),
  }),
  characters: type({
    characters: searchPerson
      .or("null")
      .array()
      .or("null")
      .pipe((value) => value ?? []),
  }),
  staff: type({
    staff: searchPerson
      .or("null")
      .array()
      .or("null")
      .pipe((value) => value ?? []),
  }),
  studios: type({
    studios: searchStudio
      .or("null")
      .array()
      .or("null")
      .pipe((value) => value ?? []),
  }),
  users: type({
    users: searchUser
      .or("null")
      .array()
      .or("null")
      .pipe((value) => compact(value)),
  }),
});

export const birthdaysResponseSchema = type({
  characters: type({
    characters: searchPerson
      .or("null")
      .array()
      .or("null")
      .pipe((value) => value ?? []),
  }),
  staff: type({
    staff: searchPerson
      .or("null")
      .array()
      .or("null")
      .pipe((value) => value ?? []),
  }),
});

export const popularCharactersResponseSchema = type({
  Page: type({
    pageInfo,
    characters: searchPerson
      .or("null")
      .array()
      .or("null")
      .pipe((value) => compact(value)),
  }),
});

export const popularStaffResponseSchema = type({
  Page: type({
    pageInfo,
    staff: searchPerson
      .or("null")
      .array()
      .or("null")
      .pipe((value) => compact(value)),
  }),
});

export const advancedMediaSearchResponseSchema = type({
  Page: type({
    pageInfo,
    media: mediaSchema
      .or("null")
      .array()
      .or("null")
      .pipe((value) => compact(value)),
  }),
});

export const advancedPeopleSearchResponseSchema = type({
  Page: type({
    pageInfo,
    "characters?": searchPerson
      .or("null")
      .array()
      .or("null")
      .pipe((value) => compact(value)),
    "staff?": searchPerson
      .or("null")
      .array()
      .or("null")
      .pipe((value) => compact(value)),
  }),
});

export const advancedUserSearchResponseSchema = type({
  Page: type({
    pageInfo,
    users: searchUser
      .or("null")
      .array()
      .or("null")
      .pipe((value) => compact(value)),
  }),
});

export const popularStudiosResponseSchema = type({
  Page: type({
    pageInfo,
    studios: searchStudio
      .or("null")
      .array()
      .or("null")
      .pipe((value) => compact(value)),
  }),
});

export const advancedStudioSearchResponseSchema = type({
  Page: type({
    pageInfo,
    studios: searchStudio
      .or("null")
      .array()
      .or("null")
      .pipe((value) => compact(value)),
  }),
});

const characterPerson = type({
  id: "number.integer",
  name: type({ full: "string" }),
  image: type({ medium: "string" }),
});

const voiceActorList = characterPerson
  .array()
  .or("null")
  .pipe((value) => value ?? []);

// One alias per StaffLanguage dub; empty lists stay empty and the cast UI
// only offers languages that actually have credits on the page.
const characterEdge = type({
  role: "string",
  vaJAPANESE: voiceActorList,
  vaENGLISH: voiceActorList,
  // Optional keys: the detail batch only selects Japanese + English; the
  // dedicated cast query selects all eight. Absent languages default to [].
  "vaKOREAN?": voiceActorList,
  "vaITALIAN?": voiceActorList,
  "vaSPANISH?": voiceActorList,
  "vaPORTUGUESE?": voiceActorList,
  "vaFRENCH?": voiceActorList,
  "vaGERMAN?": voiceActorList,
  node: characterPerson,
}).pipe((value): CharacterEdge => {
  const voiceActorsByLanguage: Partial<Record<StaffLanguage, VoiceActorCredit[]>> = {
    JAPANESE: value.vaJAPANESE,
    ENGLISH: value.vaENGLISH,
    KOREAN: value.vaKOREAN ?? [],
    ITALIAN: value.vaITALIAN ?? [],
    SPANISH: value.vaSPANISH ?? [],
    PORTUGUESE: value.vaPORTUGUESE ?? [],
    FRENCH: value.vaFRENCH ?? [],
    GERMAN: value.vaGERMAN ?? [],
  };
  return { role: value.role, voiceActorsByLanguage, node: value.node };
});

const staffEdge = type({
  role: "string",
  node: characterPerson,
});

const relationNode = type({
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

const relationEdge = type({
  relationType: "string",
  node: relationNode.or("null").pipe((value): RelationEdge["node"] => value ?? null),
});

export const franchiseResponseSchema = type({
  Media: type({
    ...mediaDefinition,
    relations: type({
      "edges?": relationEdge
        .or("null")
        .array()
        .or("null")
        .pipe((value) => compact(value)),
    })
      .or("null")
      .pipe((value): { edges: RelationEdge[] } => ({ edges: value?.edges ?? [] })),
  })
    .or("null")
    .pipe((value) => value ?? null),
});

const recommendationNode = type({
  mediaRecommendation: mediaSchema.or("null").pipe((value): Media | null => value ?? null),
  "rating?": optionalNumber,
  "user?": type({ id: "number.integer", name: "string" })
    .or("null")
    .pipe((value): RecommendationNode["user"] => value ?? undefined),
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

export const seasonRankingsResponseSchema = type({
  rated: pageMedia,
  popular: pageMedia,
  upcoming: pageMedia,
});

const recommendationPair = type({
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

const animeCalendarMedia = type({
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

const mediaConnectionsDefinition = {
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

const mediaWithSectionsDefinition = {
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

const mangaWithSectionsDefinition = {
  ...mediaDefinition,
  ...mediaConnectionsDefinition,
} as const;

export const mangaPageBatchResponseSchema = type({
  Media: type(mangaWithSectionsDefinition)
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

export const mediaReviewsResponseSchema = type({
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
    id: "number.integer",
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
    "status?": mediaStatus,
    "episodes?": optionalNumber,
    "nextAiringEpisode?": nextAiringEpisode,
    streamingEpisodes,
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
