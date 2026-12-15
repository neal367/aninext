import { animeHref, characterHref, mangaHref, staffHref, studioHref } from "@/lib/routes";
import { SITE_URL } from "@/lib/site";

import { getCollectionDisplayConfig } from "./collection-config";
import { getMediaTitle, getTitle, stripHtml } from "./media-helpers";

import type {
  BrowseCollection,
  CharacterProfile,
  FuzzyDate,
  Media,
  MediaType,
  Review,
  StaffEdge,
  StaffProfile,
  StudioProfile,
  UserProfile,
} from "../types/anime";

/**
 * schema.org graphs for the three page shapes.
 *
 * Built as plain objects (no React) so they stay testable and can be emitted
 * from whichever server component already holds the data. Every URL is
 * absolute against SITE_URL, as crawlers require.
 */

type JsonLdObject = Record<string, unknown>;

const MAX_DESCRIPTION_CHARS = 300;

export function websiteJsonLd(): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "AniNext",
    url: SITE_URL,
    inLanguage: "en",
    description: "What to watch next. A quiet index of anime and manga worth your evening.",
    // Search lives on the collection routes (`?search=`), so the action points
    // at the default collection rather than the homepage.
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/anime/trending?search={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function animeJsonLd(media: Media): JsonLdObject {
  const image = media.bannerImage ?? media.coverImage.extraLarge ?? media.coverImage.large;
  const description = stripHtml(media.description)?.slice(0, MAX_DESCRIPTION_CHARS);

  return {
    "@context": "https://schema.org",
    "@type": media.format === "MOVIE" ? "Movie" : "TVSeries",
    name: getMediaTitle(media),
    url: `${SITE_URL}${animeHref(media.id, getMediaTitle(media))}`,
    ...(image ? { image } : {}),
    ...(description ? { description } : {}),
    ...(media.genres.length > 0 ? { genre: media.genres } : {}),
    ...(media.episodes ? { numberOfEpisodes: media.episodes } : {}),
    ...(media.seasonYear ? { datePublished: String(media.seasonYear) } : {}),
    ...(media.studios?.nodes?.length
      ? {
          productionCompany: media.studios.nodes.map((studio) => ({
            "@type": "Organization",
            name: studio.name,
          })),
        }
      : {}),
    // No aggregateRating: schema.org requires ratingCount or reviewCount with
    // it, and AniList exposes a score but not how many people produced it.
    // popularity/favourites are list sizes, not rating counts.
  };
}

export function mangaJsonLd(media: Media, authors: StaffEdge[] = []): JsonLdObject {
  const image = media.bannerImage ?? media.coverImage.extraLarge ?? media.coverImage.large;
  const description = stripHtml(media.description)?.slice(0, MAX_DESCRIPTION_CHARS);

  return {
    "@context": "https://schema.org",
    "@type": "Book",
    name: getMediaTitle(media),
    url: `${SITE_URL}${mangaHref(media.id, getMediaTitle(media))}`,
    ...(image ? { image } : {}),
    ...(description ? { description } : {}),
    ...(media.genres.length > 0 ? { genre: media.genres } : {}),
    ...(media.startDate?.year ? { datePublished: String(media.startDate.year) } : {}),
    ...(authors.length > 0
      ? {
          author: authors.map((edge) => ({
            "@type": "Person",
            name: edge.node.name.full,
          })),
        }
      : {}),
  };
}

export function collectionJsonLd(
  collection: BrowseCollection,
  items: Media[],
  { page = 1, perPage = 25 }: { page?: number; perPage?: number } = {},
  mediaType: MediaType = "ANIME",
): JsonLdObject {
  const config = getCollectionDisplayConfig(collection, mediaType);
  const base = mediaType === "MANGA" ? "manga" : "anime";
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: config.title,
    url: `${SITE_URL}/${base}/${collection}`,
    numberOfItems: items.length,
    itemListElement: items.map((media, index) => {
      const title = getMediaTitle(media);
      return {
        "@type": "ListItem",
        position: (page - 1) * perPage + index + 1,
        url: `${SITE_URL}${mediaType === "MANGA" ? mangaHref(media.id, title) : animeHref(media.id, title)}`,
        name: title,
      };
    }),
  };
}

function birthDate(date: FuzzyDate | undefined): string | undefined {
  if (!date?.year || !date.month || !date.day) return undefined;
  const month = String(date.month).padStart(2, "0");
  const day = String(date.day).padStart(2, "0");
  return `${date.year}-${month}-${day}`;
}

export function staffJsonLd(staff: StaffProfile): JsonLdObject {
  const image = staff.image.large ?? staff.image.medium;
  const description = stripHtml(staff.description)?.slice(0, MAX_DESCRIPTION_CHARS);
  const birth = birthDate(staff.dateOfBirth);

  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: staff.name.full,
    url: `${SITE_URL}${staffHref(staff.id, staff.name.full)}`,
    ...(image ? { image } : {}),
    ...(description ? { description } : {}),
    ...(birth ? { birthDate: birth } : {}),
    ...(staff.primaryOccupations?.length ? { jobTitle: staff.primaryOccupations } : {}),
  };
}

export function characterJsonLd(character: CharacterProfile): JsonLdObject {
  const image = character.image.large ?? character.image.medium;
  const description = stripHtml(character.description)?.slice(0, MAX_DESCRIPTION_CHARS);
  const birth = birthDate(character.dateOfBirth);

  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: character.name.full,
    url: `${SITE_URL}${characterHref(character.id, character.name.full)}`,
    ...(image ? { image } : {}),
    ...(description ? { description } : {}),
    ...(birth ? { birthDate: birth } : {}),
  };
}

export function studioJsonLd(studio: StudioProfile): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: studio.name,
    url: `${SITE_URL}${studioHref(studio.id, studio.name)}`,
    description: `${studio.name} — anime productions, profile and works.`,
  };
}

export function userJsonLd(user: UserProfile): JsonLdObject {
  const image = user.avatar.large ?? user.avatar.medium;
  const description = stripHtml(user.about)?.slice(0, MAX_DESCRIPTION_CHARS);

  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: user.name,
    url: `${SITE_URL}/user/${encodeURIComponent(user.name)}`,
    ...(image ? { image } : {}),
    ...(description ? { description } : {}),
    ...(user.siteUrl ? { sameAs: user.siteUrl } : {}),
  };
}

export function reviewJsonLd(review: Review): JsonLdObject {
  const media = review.media;
  const description = stripHtml(review.summary)?.slice(0, MAX_DESCRIPTION_CHARS);

  return {
    "@context": "https://schema.org",
    "@type": "Review",
    ...(media
      ? {
          itemReviewed: {
            "@type": media.type === "MANGA" ? "Book" : "TVSeries",
            name: getTitle(media.title),
            url: `${SITE_URL}${
              media.type === "MANGA"
                ? mangaHref(media.id, getTitle(media.title))
                : animeHref(media.id, getTitle(media.title))
            }`,
          },
        }
      : {}),
    author: { "@type": "Person", name: review.user.name },
    ...(review.score !== undefined
      ? {
          reviewRating: {
            "@type": "Rating",
            ratingValue: review.score,
            bestRating: 100,
            worstRating: 0,
          },
        }
      : {}),
    ...(description ? { reviewBody: description } : {}),
    ...(review.createdAt ? { datePublished: new Date(review.createdAt * 1000).toISOString() } : {}),
  };
}
