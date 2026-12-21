import "@/lib/arktype.config";

/**
 * Public barrel for AniList response schemas. Definitions live in
 * `./schemas/` split by domain (shared primitives → media → people/user →
 * community → detail → browse/search); only the response schemas and the
 * parser are public — internal building blocks stay module-scoped.
 */
export { parseAniList } from "./schemas/shared";
export { mediaSchema } from "./schemas/media";
export {
  activityFeedResponseSchema,
  reviewResponseSchema,
  reviewsIndexResponseSchema,
  threadDetailResponseSchema,
  threadsResponseSchema,
} from "./schemas/community";
export {
  airingCalendarBatchResponseSchema,
  airingCalendarPageResponseSchema,
  airingDayBatchResponseSchema,
  airingDayPairBatchResponseSchema,
  airingDayResponseSchema,
  airingWeekCountsBatchResponseSchema,
  airingWeekCountsPageResponseSchema,
  animeCalendarResponseSchema,
  animePageBatchResponseSchema,
  franchiseBatchResponseSchema,
  franchiseResponseSchema,
  mangaPageBatchResponseSchema,
  mediaCastResponseSchema,
  mediaEpisodesResponseSchema,
  mediaHeaderResponseSchema,
  mediaReviewsResponseSchema,
} from "./schemas/detail";
export {
  browseByCharacterResponseSchema,
  browseByStudioResponseSchema,
  browseResponseSchema,
  countryLandingResponseSchema,
  formatLandingResponseSchema,
  genreLandingResponseSchema,
  homeFeedResponseSchema,
  recommendationsResponseSchema,
  seasonRankingsResponseSchema,
  sourceLandingResponseSchema,
} from "./schemas/browse";
export {
  characterProfileResponseSchema,
  staffProfileResponseSchema,
  studioProfileResponseSchema,
} from "./schemas/people";
export {
  advancedMediaSearchResponseSchema,
  advancedPeopleSearchResponseSchema,
  advancedStudioSearchResponseSchema,
  advancedUserSearchResponseSchema,
  birthdaysResponseSchema,
  browseVocabularyResponseSchema,
  externalLinkSourcesResponseSchema,
  globalSearchResponseSchema,
  popularCharactersResponseSchema,
  popularStaffResponseSchema,
  popularStudiosResponseSchema,
  sitemapBucketsResponseSchema,
  sitemapIdsResponseSchema,
  tagCollectionResponseSchema,
} from "./schemas/search";
export {
  mediaListCollectionBatchResponseSchema,
  mediaListCollectionResponseSchema,
  userIdResponseSchema,
  userFavouritesPageResponseSchema,
  userListBundleResponseSchema,
  userProfileResponseSchema,
  userStatsInsightsResponseSchema,
} from "./schemas/user";
