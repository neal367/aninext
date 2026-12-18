import "@/lib/arktype.config";
import { type } from "arktype";

import { compact } from "../anime-nodes";
import { cover, mediaType, optionalNumber, optionalString, pageInfo, title } from "./shared";
import { userListMedia } from "./user";

import type {
  ActivityItem,
  ActivityUser,
  Review,
  ThreadCategory,
  ThreadCommentItem,
  ThreadCommentReply,
  ThreadDetail,
  ThreadSummary,
  UserListMedia,
} from "../../types/anime";

export const reviewUser = type({
  "id?": optionalNumber,
  name: type("string | null").pipe((value) => value ?? "Unknown"),
  "avatar?": type({ "medium?": optionalString })
    .or("null")
    .pipe((value): Review["user"]["avatar"] => value ?? undefined),
});

export const reviewMedia = type({
  id: "number.integer",
  "type?": mediaType,
  title,
  coverImage: cover,
});

export const review = type({
  id: "number.integer",
  "summary?": optionalString,
  "body?": optionalString,
  "rating?": optionalNumber,
  "ratingAmount?": optionalNumber,
  "score?": optionalNumber,
  "createdAt?": optionalNumber,
  "updatedAt?": optionalNumber,
  "siteUrl?": optionalString,
  user: reviewUser.or("null").pipe((value): Review["user"] => value ?? { name: "Unknown" }),
  "media?": reviewMedia.or("null").pipe((value): Review["media"] => value ?? undefined),
});

export const reviews = type({
  "nodes?": review
    .or("null")
    .array()
    .or("null")
    .pipe((value): Review[] => compact(value)),
})
  .or("null")
  .pipe((value): { nodes: Review[] } => ({ nodes: value?.nodes ?? [] }));

export const reviewConnection = review
  .or("null")
  .array()
  .or("null")
  .pipe((value): Review[] => compact(value));

export const activityUser = type({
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
export const activityItem = type({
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

export const threadCategory = type({ id: "number.integer", name: "string" });

export const threadBase = {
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

export const threadSummary = type(threadBase);

export const threadDetail = type({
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
export const threadCommentChild = type({
  id: "number.integer",
  comment: type("string | null").pipe((value) => value ?? ""),
  "createdAt?": optionalNumber,
  user: activityUser,
});

export const threadComment = type({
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
