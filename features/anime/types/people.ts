import type { FuzzyDate, MediaCoverImage, MediaFormat, MediaTitle, PageInfo } from "./media";

/**
 * Dub languages fetched for `voiceActors(language:)`. AniList rejects more
 * than eight aliases of one field in a single selection set ("may use at
 * most 8 response keys"), so HEBREW and HUNGARIAN from the full
 * `StaffLanguage` enum are deliberately not fetched.
 */
export type StaffLanguage =
  | "JAPANESE"
  | "ENGLISH"
  | "KOREAN"
  | "ITALIAN"
  | "SPANISH"
  | "PORTUGUESE"
  | "FRENCH"
  | "GERMAN";

export const STAFF_LANGUAGES: readonly StaffLanguage[] = [
  "JAPANESE",
  "ENGLISH",
  "KOREAN",
  "ITALIAN",
  "SPANISH",
  "PORTUGUESE",
  "FRENCH",
  "GERMAN",
] as const;

export interface VoiceActorCredit {
  id: number;
  name: { full: string };
  image: { medium?: string | undefined; large?: string | undefined };
}

export interface CharacterEdge {
  role: string;
  /** Voice credits keyed by dub language; absent languages have no dub cast. */
  voiceActorsByLanguage: Partial<Record<StaffLanguage, VoiceActorCredit[]>>;
  node: {
    id: number;
    name: { full: string };
    image: { medium?: string | undefined; large?: string | undefined };
  };
}

export interface StaffEdge {
  role: string;
  node: {
    id: number;
    name: { full: string };
    image: { medium?: string | undefined; large?: string | undefined };
  };
}

export interface SearchPerson {
  id: number;
  name: { full: string; native?: string | undefined };
  image: { medium?: string | undefined; large?: string | undefined };
  favourites?: number | undefined;
}

export interface SearchStudio {
  id: number;
  name: string;
  isAnimationStudio: boolean;
  favourites?: number | undefined;
}

/** The slim media shape shown on staff, character and studio pages. */
export interface EntityMedia {
  id: number;
  type?: string | undefined;
  title: MediaTitle;
  coverImage: MediaCoverImage;
  format?: MediaFormat | undefined;
  seasonYear?: number | undefined;
  averageScore?: number | undefined;
}

export interface StaffRoleEdge {
  staffRole: string;
  node: EntityMedia;
}

export interface StaffVoiceEdge {
  characters: {
    id: number;
    name: { full: string };
    image?: { medium?: string | undefined; large?: string | undefined } | undefined;
  }[];
  node: EntityMedia;
}

/** AniList `HeightValue`: metric centimeters plus a human imperial string. */
export interface HeightValue {
  metric?: number | undefined;
  imperial?: string | undefined;
}

/** AniList `Height` object: a single stated height, or a min–max range. */
export interface HeightInfo {
  initial?: HeightValue | undefined;
  min?: HeightValue | undefined;
  max?: HeightValue | undefined;
}

export interface CharacterRoleEdge {
  characterRole: string;
  voiceActors: { id: number; name: { full: string } }[];
  voiceActorsEnglish: { id: number; name: { full: string } }[];
  node: EntityMedia;
}

export interface StaffProfile {
  id: number;
  name: { full: string; native?: string | undefined };
  image: { large?: string | undefined; medium?: string | undefined };
  description?: string | undefined;
  language?: string | undefined;
  primaryOccupations?: string[] | undefined;
  gender?: string | undefined;
  dateOfBirth?: FuzzyDate | undefined;
  dateOfDeath?: FuzzyDate | undefined;
  age?: number | undefined;
  yearsActive?: number[] | undefined;
  homeTown?: string | undefined;
  bloodType?: string | undefined;
  height?: HeightInfo | undefined;
  favourites?: number | undefined;
  siteUrl?: string | undefined;
  staffMedia: StaffRoleEdge[];
  characterMedia: StaffVoiceEdge[];
}

export interface CharacterProfile {
  id: number;
  name: {
    full: string;
    native?: string | undefined;
    alternative?: string[] | undefined;
  };
  image: { large?: string | undefined; medium?: string | undefined };
  description?: string | undefined;
  gender?: string | undefined;
  dateOfBirth?: FuzzyDate | undefined;
  age?: string | undefined;
  bloodType?: string | undefined;
  height?: HeightInfo | undefined;
  favourites?: number | undefined;
  siteUrl?: string | undefined;
  appearances: CharacterRoleEdge[];
}

export interface StudioMediaEdge {
  isMainStudio: boolean;
  node: EntityMedia;
}

export interface StudioProfile {
  id: number;
  name: string;
  isAnimationStudio: boolean;
  favourites?: number | undefined;
  siteUrl?: string | undefined;
  productions: StudioMediaEdge[];
  productionPageInfo: PageInfo;
}
