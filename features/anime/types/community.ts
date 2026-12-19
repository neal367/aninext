import type { MediaCoverImage, MediaTitle, MediaType } from "./media";
import type { UserListMedia } from "./user";

export interface ActivityUser {
  id?: number | undefined;
  name: string;
  avatar?: { medium?: string | undefined } | undefined;
}

export interface TextActivityItem {
  kind: "text";
  id: number;
  text: string;
  createdAt: number;
  likeCount: number;
  replyCount: number;
  siteUrl?: string | undefined;
  user: ActivityUser;
}

interface ListActivityItem {
  kind: "list";
  id: number;
  status: string;
  progress: string;
  createdAt: number;
  likeCount: number;
  replyCount: number;
  siteUrl?: string | undefined;
  user: ActivityUser;
  media?: UserListMedia | undefined;
}

export type ActivityItem = TextActivityItem | ListActivityItem;

/** Activity feed scope: `all` = text + list updates (never private messages). */
export type ActivityTypeParam = "all" | "text" | "list";

export interface ThreadCategory {
  id: number;
  name: string;
}

export interface ThreadSummary {
  id: number;
  title: string;
  replyCount: number;
  viewCount: number;
  likeCount: number;
  isSticky: boolean;
  isLocked: boolean;
  repliedAt?: number | undefined;
  createdAt?: number | undefined;
  updatedAt?: number | undefined;
  siteUrl?: string | undefined;
  user: ActivityUser;
  categories: ThreadCategory[];
  mediaCategories: UserListMedia[];
}

export interface ThreadDetail extends ThreadSummary {
  body: string;
}

export interface ThreadCommentReply {
  id: number;
  comment: string;
  createdAt?: number | undefined;
  user: ActivityUser;
}

export interface ThreadCommentItem {
  id: number;
  comment: string;
  likeCount?: number | undefined;
  createdAt?: number | undefined;
  siteUrl?: string | undefined;
  user: ActivityUser;
  replies: ThreadCommentReply[];
}

/** One community recommendation pair: fans of `media` also like the recommendation. */
export interface RecommendationPair {
  id: number;
  rating: number;
  user?: ActivityUser | undefined;
  media: UserListMedia;
  mediaRecommendation: UserListMedia;
}

export interface Review {
  id: number;
  summary?: string | undefined;
  body?: string | undefined;
  rating?: number | undefined;
  ratingAmount?: number | undefined;
  score?: number | undefined;
  createdAt?: number | undefined;
  updatedAt?: number | undefined;
  siteUrl?: string | undefined;
  user: {
    id?: number | undefined;
    name: string;
    avatar?: { medium?: string | undefined } | undefined;
  };
  media?:
    | {
        id: number;
        type?: MediaType | undefined;
        title: MediaTitle;
        coverImage: MediaCoverImage;
      }
    | undefined;
}

/** Sort modes for a per-title review listing; URL params stay lowercase. */
export type MediaReviewSort = "rating" | "newest" | "score";

/** Sort modes for the forum thread index; URL params stay lowercase. */
export type ThreadSortParam = "replied" | "viewed";
