import "@/lib/arktype.config";
import { type } from "arktype";

import { compact } from "../anime-nodes";
import { mediaSchema } from "./media";
import {
  optionalBoolean,
  optionalNumber,
  optionalString,
  pageInfo,
  searchPerson,
  searchStudio,
  title,
} from "./shared";

import type { SearchUser } from "../../types/anime";

/** Server Action argument for the command-palette type-ahead. */
export const paletteQueryInput = type("string");

export const tagOption = type({
  name: "string",
  "category?": optionalString,
  "isAdult?": optionalBoolean,
});

export const externalLinkSource = type({
  id: "number.integer",
  site: "string",
  "type?": optionalString,
});

const externalLinkSourceList = externalLinkSource
  .or("null")
  .array()
  .or("null")
  .pipe((value) => compact(value));

const tagOptionList = tagOption
  .or("null")
  .array()
  .or("null")
  .pipe((value) => compact(value));

export const externalLinkSourcesResponseSchema = type({
  ExternalLinkSourceCollection: externalLinkSourceList,
});

export const tagCollectionResponseSchema = type({
  MediaTagCollection: tagOptionList,
});

/** One batched request for both browse filter vocabularies. */
export const browseVocabularyResponseSchema = type({
  MediaTagCollection: tagOptionList,
  ExternalLinkSourceCollection: externalLinkSourceList,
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

const sitemapMediaBucket = type({
  media: type({ id: "number.integer", title })
    .or("null")
    .array()
    .or("null")
    .pipe((value) => compact(value)),
});

/** One batched sitemap fetch: ten query aliases instead of ten round trips. */
export const sitemapBucketsResponseSchema = type({
  animeTop100a: sitemapMediaBucket,
  animeTop100b: sitemapMediaBucket,
  animeAllTimePopular: sitemapMediaBucket,
  animeAllTimePopular2: sitemapMediaBucket,
  animeTrending: sitemapMediaBucket,
  animeUpcoming: sitemapMediaBucket,
  mangaPopular: sitemapMediaBucket,
  mangaTop: sitemapMediaBucket,
  mangaTrending: sitemapMediaBucket,
  mangaNewest: sitemapMediaBucket,
});

export const searchUser = type({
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
