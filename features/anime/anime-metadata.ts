import {
  getAnimePageBatch,
  getCharacterProfile,
  getMangaPageBatch,
  getReview,
  getStaffProfile,
  getStudioProfile,
  getUserProfile,
} from "./anime-queries";
import { getTitle, stripHtml } from "./lib/media-helpers";

import type { Metadata } from "next";

function profileMetadata({
  title,
  description,
  image,
  path,
}: {
  title: string;
  description?: string | undefined;
  image?: string | undefined;
  path: string;
}): Metadata {
  const body = stripHtml(description)?.slice(0, 160) ?? "";

  return {
    title,
    description: body,
    openGraph: {
      title,
      description: body,
      images: image ? [{ url: image }] : [],
    },
    alternates: { canonical: path },
  };
}

export async function getAnimeMetadata(id: number): Promise<Metadata> {
  try {
    const { media } = await getAnimePageBatch(id);
    if (!media) return {};

    const title = media.title.english ?? media.title.romaji ?? "Unknown";
    const description = stripHtml(media.description)?.slice(0, 160) ?? "";

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        images: media.bannerImage ? [{ url: media.bannerImage }] : [],
      },
      alternates: { canonical: `/anime/${id}` },
    };
  } catch {
    // Metadata should not prevent the page from rendering its own retryable
    // error state when AniList is unavailable.
    return {};
  }
}

export async function getMangaMetadata(id: number): Promise<Metadata> {
  try {
    const { media } = await getMangaPageBatch(id);
    if (!media) return {};

    const title = media.title.english ?? media.title.romaji ?? "Unknown";
    const description = stripHtml(media.description)?.slice(0, 160) ?? "";

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        images: media.bannerImage ? [{ url: media.bannerImage }] : [],
      },
      alternates: { canonical: `/manga/${id}` },
    };
  } catch {
    return {};
  }
}

export async function getStaffMetadata(id: number): Promise<Metadata> {
  try {
    const staff = await getStaffProfile(id);
    if (!staff) return {};
    return profileMetadata({
      title: staff.name.full,
      description: staff.description,
      image: staff.image.large ?? staff.image.medium,
      path: `/staff/${id}`,
    });
  } catch {
    return {};
  }
}

export async function getCharacterMetadata(id: number): Promise<Metadata> {
  try {
    const character = await getCharacterProfile(id);
    if (!character) return {};
    return profileMetadata({
      title: character.name.full,
      description: character.description,
      image: character.image.large ?? character.image.medium,
      path: `/character/${id}`,
    });
  } catch {
    return {};
  }
}

export async function getStudioMetadata(id: number): Promise<Metadata> {
  try {
    const studio = await getStudioProfile(id);
    if (!studio) return {};
    return profileMetadata({
      title: studio.name,
      description: `${studio.name} — anime productions, profile and works.`,
      path: `/studio/${id}`,
    });
  } catch {
    return {};
  }
}

export async function getUserMetadata(name: string): Promise<Metadata> {
  try {
    const user = await getUserProfile(name);
    if (!user) return {};
    const description = stripHtml(user.about)?.slice(0, 160) ?? "";
    return {
      title: `${user.name} — AniList profile`,
      description,
      openGraph: {
        title: `${user.name} on AniList`,
        description,
        images: user.bannerImage ? [{ url: user.bannerImage }] : [],
      },
      alternates: { canonical: `/user/${encodeURIComponent(user.name)}` },
      robots: { index: false, follow: true },
    };
  } catch {
    return {};
  }
}

export async function getReviewMetadata(id: number): Promise<Metadata> {
  try {
    const review = await getReview(id);
    if (!review) return {};
    const title = review.media ? `${getTitle(review.media.title)} review` : "AniList review";
    return {
      title,
      description: stripHtml(review.summary)?.slice(0, 160) ?? "",
      alternates: { canonical: `/review/${id}` },
      robots: { index: false, follow: true },
    };
  } catch {
    return {};
  }
}
