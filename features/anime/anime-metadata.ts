import { notFound } from "next/navigation";

import { animeHref, characterHref, mangaHref, staffHref, studioHref } from "@/lib/routes";

import {
  getAnimePageBatch,
  getCharacterProfile,
  getFranchise,
  getMangaPageBatch,
  getMediaCast,
  getMediaEpisodes,
  getMediaHeader,
  getMediaReviews,
  getReview,
  getStaffProfile,
  getStudioProfile,
  getThread,
  getUserId,
  getUserProfile,
} from "./anime-queries";
import { getTitle, stripHtml } from "./lib/media-helpers";
import { userTabMetadata, type UserTab } from "./lib/user-tabs";

import type { MediaTitle, MediaType } from "./types/anime";
import type { Metadata } from "next";

interface MetadataMedia {
  title: MediaTitle;
  bannerImage?: string | undefined;
  description?: string | undefined;
}

function profileMetadata({
  title,
  description,
  image,
  path,
  ogTitle,
  robots,
}: {
  title: string;
  description?: string | undefined;
  image?: string | undefined;
  path: string;
  ogTitle?: string | undefined;
  robots?: Metadata["robots"];
}): Metadata {
  const body = stripHtml(description)?.slice(0, 160) ?? "";

  return {
    title,
    description: body,
    openGraph: {
      title: ogTitle ?? title,
      description: body,
      images: image ? [{ url: image }] : [],
    },
    alternates: { canonical: path },
    ...(robots ? { robots } : {}),
  };
}

export interface MediaMetadataSuffix {
  /** Appended to the title, e.g. `"cast"` → `"One Piece cast"`. */
  label: string;
  /** Appended to the canonical detail path, e.g. `"/cast"`. */
  path: string;
  description: (title: string) => string;
}

/**
 * Metadata for a media detail page or one of its sub-pages (cast, reviews,
 * franchise, episodes). One cached batch read serves every variant; AniList
 * failures degrade to empty metadata so the page renders its own error state.
 */
async function mediaForMetadata(
  id: number,
  mediaType: MediaType,
  suffix: MediaMetadataSuffix | undefined,
): Promise<MetadataMedia | null> {
  if (!suffix) {
    return mediaType === "MANGA"
      ? (await getMangaPageBatch(id)).media
      : (await getAnimePageBatch(id)).media;
  }
  // Reuse the same cached query the subpage body reads instead of fetching a
  // separate header + section pair on a cold subpage.
  switch (suffix.path) {
    case "/cast":
      return (await getMediaCast(id, mediaType, 1)).media;
    case "/episodes":
      return getMediaEpisodes(id);
    case "/franchise":
      return (await getFranchise(id, mediaType)).media;
    case "/reviews":
      return (await getMediaReviews(id, mediaType)).media;
    default:
      return getMediaHeader(id, mediaType);
  }
}

export async function mediaMetadata(
  id: number,
  mediaType: MediaType,
  suffix?: MediaMetadataSuffix | undefined,
): Promise<Metadata> {
  let media;
  try {
    media = await mediaForMetadata(id, mediaType, suffix);
  } catch {
    return {};
  }
  if (!media) notFound();

  const baseTitle = getTitle(media.title);
  // Subpages keep their existing id-only URLs; detail pages use the readable
  // id + title slug canonical.
  const basePath = mediaType === "MANGA" ? `/manga/${id}` : `/anime/${id}`;
  const detailPath = mediaType === "MANGA" ? mangaHref(id, baseTitle) : animeHref(id, baseTitle);
  return profileMetadata({
    title: suffix ? `${baseTitle} ${suffix.label}` : baseTitle,
    description: suffix ? suffix.description(baseTitle) : media.description,
    image: media.bannerImage,
    path: suffix ? `${basePath}${suffix.path}` : detailPath,
  });
}

export async function getStaffMetadata(id: number): Promise<Metadata> {
  let staff;
  try {
    staff = await getStaffProfile(id);
  } catch {
    return {};
  }
  if (!staff) notFound();
  return profileMetadata({
    title: staff.name.full,
    description: staff.description,
    image: staff.image.large ?? staff.image.medium,
    path: staffHref(id, staff.name.full),
  });
}

export async function getCharacterMetadata(id: number): Promise<Metadata> {
  let character;
  try {
    character = await getCharacterProfile(id);
  } catch {
    return {};
  }
  if (!character) notFound();
  return profileMetadata({
    title: character.name.full,
    description: character.description,
    image: character.image.large ?? character.image.medium,
    path: characterHref(id, character.name.full),
  });
}

export async function getStudioMetadata(id: number): Promise<Metadata> {
  let studio;
  try {
    studio = await getStudioProfile(id);
  } catch {
    return {};
  }
  if (!studio) notFound();
  return profileMetadata({
    title: studio.name,
    description: `${studio.name} — anime productions, profile and works.`,
    path: studioHref(id, studio.name),
  });
}

export async function getUserMetadata(name: string): Promise<Metadata> {
  let user;
  try {
    user = await getUserProfile(name);
  } catch {
    return {};
  }
  if (!user) notFound();
  return profileMetadata({
    title: `${user.name} — AniList profile`,
    ogTitle: `${user.name} on AniList`,
    description: user.about,
    image: user.bannerImage,
    path: `/user/${encodeURIComponent(user.name)}`,
    robots: { index: false, follow: true },
  });
}

export async function getUserTabMetadata(name: string, tab: UserTab): Promise<Metadata> {
  try {
    if ((await getUserId(name)) === null) notFound();
  } catch {
    // Upstream failures stay metadata-less; the page renders its error panel.
  }
  return userTabMetadata(name, tab);
}

export async function getThreadMetadata(id: number): Promise<Metadata> {
  let data;
  try {
    data = await getThread(id);
  } catch {
    return {};
  }
  if (!data) notFound();
  const description = stripHtml(data.thread.body)?.slice(0, 160);
  return {
    title: data.thread.title,
    ...(description ? { description } : {}),
    alternates: { canonical: `/thread/${id}` },
  };
}

export async function getReviewMetadata(id: number): Promise<Metadata> {
  let review;
  try {
    review = await getReview(id);
  } catch {
    return {};
  }
  if (!review) notFound();
  return profileMetadata({
    title: review.media ? `${getTitle(review.media.title)} review` : "AniList review",
    description: stripHtml(review.summary),
    path: `/review/${id}`,
    robots: { index: false, follow: true },
  });
}
