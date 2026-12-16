import "server-only";
import { cacheTag, cacheLife } from "next/cache";

import { anilistFetch } from "@/lib/anilist";
import { AniListError } from "@/lib/anilist-errors";

import { ANIME_CACHE } from "../anime-cache";
import { compact } from "../lib/anime-nodes";
import {
  mediaReviewsResponseSchema,
  parseAniList,
  activityFeedResponseSchema,
  threadDetailResponseSchema,
  threadsResponseSchema,
  reviewResponseSchema,
  reviewsIndexResponseSchema,
} from "../lib/anime-schemas";
import { MEDIA_SECTION_HEADER_FIELDS } from "./shared";

import type {
  Media,
  MediaReviewSort,
  MediaType,
  ActivityItem,
  ActivityTypeParam,
  Review,
  ThreadCommentItem,
  ThreadDetail,
  ThreadSummary,
} from "../types/anime";

const REVIEWS_INDEX_QUERY = `
  query ReviewsIndex($page: Int) {
    Page(page: $page, perPage: 24) {
      pageInfo { hasNextPage total }
      reviews(sort: [RATING_DESC]) {
        id
        summary
        rating
        ratingAmount
        score
        createdAt
        siteUrl
        user { id name avatar { medium } }
        media { id type title { romaji english userPreferred } coverImage { large medium color } }
      }
    }
  }
`;

const REVIEW_QUERY = `
  query Review($id: Int) {
    Page(page: 1, perPage: 1) {
      reviews(id: $id) {
        id
        summary
        body
        rating
        ratingAmount
        score
        createdAt
        siteUrl
        user { id name avatar { medium } }
        media { id type title { romaji english userPreferred } coverImage { large medium color } }
      }
    }
  }
`;

export async function getReviewsIndex(
  page: number,
): Promise<{ items: Review[]; pageInfo: { total: number; hasNextPage: boolean } }> {
  "use cache: remote";
  const currentPage = Number.isSafeInteger(page) && page > 0 ? page : 1;
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.reviewsIndex(currentPage));
  cacheLife("home");

  const data = await anilistFetch<unknown>(REVIEWS_INDEX_QUERY, { page: currentPage });
  const parsed = parseAniList(reviewsIndexResponseSchema, data);

  return {
    items: compact(parsed.Page.reviews),
    pageInfo: parsed.Page.pageInfo,
  };
}

export async function getReview(id: number): Promise<Review | null> {
  "use cache: remote";
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.review(id));
  cacheLife("detail");

  try {
    const data = await anilistFetch<unknown>(REVIEW_QUERY, { id });
    const parsed = parseAniList(reviewResponseSchema, data);
    return parsed.Page.reviews[0] ?? null;
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return null;
    throw error;
  }
}

const MEDIA_REVIEWS_QUERY = `
  query MediaReviews($id: Int, $type: MediaType, $page: Int, $sort: ReviewSort) {
    media: Media(id: $id, type: $type) {
      ${MEDIA_SECTION_HEADER_FIELDS}
    }
    Page(page: $page, perPage: 24) {
      pageInfo { hasNextPage total }
      reviews(mediaId: $id, sort: [$sort]) {
        id
        summary
        rating
        ratingAmount
        score
        createdAt
        updatedAt
        siteUrl
        user { id name avatar { medium } }
        media { id type title { romaji english userPreferred } coverImage { large medium color } }
      }
    }
  }
`;

const MEDIA_REVIEW_SORTS = {
  rating: "RATING_DESC",
  newest: "CREATED_AT_DESC",
  score: "SCORE_DESC",
} as const satisfies Record<MediaReviewSort, string>;

/** Every review of one title, paginated — the detail batch only carries three. */
export async function getMediaReviews(
  mediaId: number,
  mediaType: MediaType,
  sort: MediaReviewSort = "rating",
  page = 1,
): Promise<{
  media: Media | null;
  items: Review[];
  pageInfo: { total: number; hasNextPage: boolean };
}> {
  "use cache: remote";
  const currentPage = Number.isSafeInteger(page) && page > 0 ? page : 1;
  cacheTag(
    ANIME_CACHE.all,
    ANIME_CACHE.detail(mediaId),
    ANIME_CACHE.subSection(mediaId, "reviews"),
    ANIME_CACHE.mediaReviews(mediaId, currentPage, sort),
  );
  cacheLife("home");

  try {
    const data = await anilistFetch<unknown>(MEDIA_REVIEWS_QUERY, {
      id: mediaId,
      type: mediaType,
      page: currentPage,
      sort: MEDIA_REVIEW_SORTS[sort],
    });
    const parsed = parseAniList(mediaReviewsResponseSchema, data);

    return {
      media: parsed.media,
      items: parsed.Page.reviews,
      pageInfo: parsed.Page.pageInfo,
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) {
      return {
        media: null,
        items: [],
        pageInfo: { total: 0, hasNextPage: false },
      };
    }
    throw error;
  }
}

const ACTIVITY_FEED_QUERY = `
  query ActivityFeed($page: Int, $perPage: Int, $userId: Int, $typeIn: [ActivityType]) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total hasNextPage }
      activities(userId: $userId, type_in: $typeIn, sort: [ID_DESC]) {
        ... on TextActivity {
          id
          text
          createdAt
          likeCount
          replyCount
          siteUrl
          user { id name avatar { medium } }
        }
        ... on ListActivity {
          id
          status
          progress
          createdAt
          likeCount
          replyCount
          siteUrl
          user { id name avatar { medium } }
          media {
            id
            type
            title { romaji english userPreferred }
            coverImage { large medium color }
            format
            status
            episodes
            chapters
            volumes
            averageScore
          }
        }
      }
    }
  }
`;

const ACTIVITY_TYPE_IN = {
  all: ["TEXT", "ANIME_LIST", "MANGA_LIST", "MEDIA_LIST"],
  text: ["TEXT"],
  list: ["ANIME_LIST", "MANGA_LIST", "MEDIA_LIST"],
} as const satisfies Record<ActivityTypeParam, readonly string[]>;

/** Latest public activity (text posts + list updates), optionally per user. */
export async function getActivityFeed(options: {
  userId?: number | undefined;
  type?: ActivityTypeParam | undefined;
  page?: number | undefined;
}): Promise<{ items: ActivityItem[]; pageInfo: { total: number; hasNextPage: boolean } }> {
  "use cache: remote";
  const type = options.type ?? "all";
  const page =
    Number.isSafeInteger(options.page) && (options.page ?? 0) > 0 ? (options.page as number) : 1;
  const scope = options.userId === undefined ? "global" : `user-${options.userId}`;
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.activityFeed(scope, type, page));
  cacheLife("trending");

  const variables: Record<string, unknown> = {
    page,
    perPage: 25,
    typeIn: ACTIVITY_TYPE_IN[type],
  };
  if (options.userId !== undefined) variables["userId"] = options.userId;

  const data = await anilistFetch<unknown>(ACTIVITY_FEED_QUERY, variables);
  const parsed = parseAniList(activityFeedResponseSchema, data);

  return { items: parsed.Page.activities, pageInfo: parsed.Page.pageInfo };
}

const THREAD_SUMMARY_FIELDS = `
  id
  title
  replyCount
  viewCount
  likeCount
  isSticky
  isLocked
  repliedAt
  createdAt
  updatedAt
  siteUrl
  user { id name avatar { medium } }
  categories { id name }
  mediaCategories {
    id
    type
    title { romaji english userPreferred }
    coverImage { large medium color }
    format
    status
    episodes
    chapters
    volumes
    averageScore
  }
`;

const THREADS_QUERY = `
  query Threads($page: Int, $sort: ThreadSort) {
    Page(page: $page, perPage: 24) {
      pageInfo { total hasNextPage }
      threads(sort: [$sort]) {
        ${THREAD_SUMMARY_FIELDS}
      }
    }
  }
`;

export type ThreadSortParam = "replied" | "viewed";

const THREAD_SORTS = {
  replied: "REPLIED_AT_DESC",
  viewed: "VIEW_COUNT_DESC",
} as const satisfies Record<ThreadSortParam, string>;

/** Forum thread index under one sort. */
export async function getThreads(
  sort: ThreadSortParam = "replied",
  page = 1,
): Promise<{ items: ThreadSummary[]; pageInfo: { total: number; hasNextPage: boolean } }> {
  "use cache: remote";
  const currentPage = Number.isSafeInteger(page) && page > 0 ? page : 1;
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.threads(sort, currentPage));
  cacheLife("home");

  const data = await anilistFetch<unknown>(THREADS_QUERY, {
    page: currentPage,
    sort: THREAD_SORTS[sort],
  });
  const parsed = parseAniList(threadsResponseSchema, data);

  return { items: parsed.Page.threads, pageInfo: parsed.Page.pageInfo };
}

const THREAD_DETAIL_QUERY = `
  query ThreadDetail($id: Int, $page: Int) {
    Thread(id: $id) {
      ${THREAD_SUMMARY_FIELDS}
      body
    }
    comments: Page(page: $page, perPage: 25) {
      pageInfo { total hasNextPage }
      threadComments(threadId: $id, sort: [ID]) {
        id
        comment
        likeCount
        createdAt
        siteUrl
        user { id name avatar { medium } }
        childComments
      }
    }
  }
`;

/** One thread body plus one page of its comments (nested replies included). */
export async function getThread(
  id: number,
  page = 1,
): Promise<{
  thread: ThreadDetail;
  comments: ThreadCommentItem[];
  pageInfo: { total: number; hasNextPage: boolean };
} | null> {
  "use cache: remote";
  const currentPage = Number.isSafeInteger(page) && page > 0 ? page : 1;
  cacheTag(ANIME_CACHE.all, ANIME_CACHE.thread(id), ANIME_CACHE.threadComments(id, currentPage));
  cacheLife("home");

  try {
    const data = await anilistFetch<unknown>(THREAD_DETAIL_QUERY, { id, page: currentPage });
    const parsed = parseAniList(threadDetailResponseSchema, data);
    if (!parsed.Thread) return null;

    return {
      thread: parsed.Thread,
      comments: parsed.comments.threadComments,
      pageInfo: parsed.comments.pageInfo,
    };
  } catch (error) {
    if (error instanceof AniListError && error.status === 404) return null;
    throw error;
  }
}
