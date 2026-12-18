import "@/lib/arktype.config";
import { type } from "arktype";

import { compact } from "../anime-nodes";
import {
  cover,
  fuzzyDate,
  heightInfo,
  mediaFormat,
  optionalNumber,
  optionalString,
  pageInfo,
  personName,
  title,
} from "./shared";

import type {
  CharacterEdge,
  CharacterRoleEdge,
  StaffEdge,
  StaffLanguage,
  StaffRoleEdge,
  StaffVoiceEdge,
  StudioMediaEdge,
  VoiceActorCredit,
} from "../../types/anime";

export const entityMedia = type({
  id: "number.integer",
  "type?": optionalString,
  title,
  coverImage: cover,
  "format?": mediaFormat,
  "seasonYear?": optionalNumber,
  "averageScore?": optionalNumber,
});

export const entityPerson = type({
  id: "number.integer",
  name: personName,
});

export const staffRoleEdge = type({
  "staffRole?": optionalString,
  "node?": entityMedia.or("null"),
}).pipe((value): StaffRoleEdge | null => {
  if (!value.node) return null;
  return { staffRole: value.staffRole ?? "", node: value.node };
});

export const staffVoiceCharacter = type({
  id: "number.integer",
  name: personName,
  "image?": type({ "medium?": optionalString, "large?": optionalString })
    .or("null")
    .pipe((value) => value ?? undefined),
});

export const staffVoiceEdge = type({
  characters: staffVoiceCharacter
    .array()
    .or("null")
    .pipe((value) => value ?? []),
  "node?": entityMedia.or("null"),
}).pipe((value): StaffVoiceEdge | null => {
  if (!value.node) return null;
  return { characters: value.characters, node: value.node };
});

export const staffMediaConnection = type({
  "edges?": staffRoleEdge
    .or("null")
    .array()
    .or("null")
    .pipe((value): StaffRoleEdge[] => compact(value)),
})
  .or("null")
  .pipe((value): { edges: StaffRoleEdge[] } => ({ edges: value?.edges ?? [] }));

export const characterMediaConnection = type({
  "edges?": staffVoiceEdge
    .or("null")
    .array()
    .or("null")
    .pipe((value): StaffVoiceEdge[] => compact(value)),
})
  .or("null")
  .pipe((value): { edges: StaffVoiceEdge[] } => ({ edges: value?.edges ?? [] }));

export const staffProfile = type({
  id: "number.integer",
  name: personName,
  image: type({ "large?": optionalString, "medium?": optionalString })
    .or("null")
    .pipe((value) => value ?? {}),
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

export const characterRoleEdge = type({
  "characterRole?": optionalString,
  voiceActors: entityPerson
    .array()
    .or("null")
    .pipe((value) => value ?? []),
  voiceActorsEnglish: entityPerson
    .array()
    .or("null")
    .pipe((value) => value ?? []),
  "node?": entityMedia.or("null"),
}).pipe((value): CharacterRoleEdge | null => {
  if (!value.node) return null;
  return {
    characterRole: value.characterRole ?? "",
    voiceActors: value.voiceActors,
    voiceActorsEnglish: value.voiceActorsEnglish,
    node: value.node,
  };
});

export const characterMedia = type({
  "edges?": characterRoleEdge
    .or("null")
    .array()
    .or("null")
    .pipe((value): CharacterRoleEdge[] => compact(value)),
})
  .or("null")
  .pipe((value): { edges: CharacterRoleEdge[] } => ({ edges: value?.edges ?? [] }));

export const characterProfile = type({
  id: "number.integer",
  name: type({
    full: type("string | null").pipe((value) => value ?? "Unknown"),
    "native?": optionalString,
    "alternative?": type("string[] | null").pipe((value) => value ?? undefined),
  })
    .or("null")
    .pipe((value) => value ?? { full: "Unknown" }),
  image: type({ "large?": optionalString, "medium?": optionalString })
    .or("null")
    .pipe((value) => value ?? {}),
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

export const studioMediaEdge = type({
  isMainStudio: "boolean",
  "node?": entityMedia.or("null"),
}).pipe((value): StudioMediaEdge | null => {
  if (!value.node) return null;
  return { isMainStudio: value.isMainStudio, node: value.node };
});

export const studioMedia = type({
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

export const studioProfile = type({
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

export const characterPerson = type({
  id: "number.integer",
  name: personName,
  image: type({ "medium?": optionalString, "large?": optionalString })
    .or("null")
    .pipe((value) => value ?? {}),
});

export const voiceActorList = characterPerson
  .array()
  .or("null")
  .pipe((value) => value ?? []);

// One alias per StaffLanguage dub; empty lists stay empty and the cast UI
// only offers languages that actually have credits on the page.
export const characterEdge = type({
  "role?": optionalString,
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
  "node?": characterPerson.or("null"),
}).pipe((value): CharacterEdge | null => {
  if (!value.node) return null;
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
  return { role: value.role ?? "", voiceActorsByLanguage, node: value.node };
});

export const staffEdge = type({
  "role?": optionalString,
  "node?": characterPerson.or("null"),
}).pipe((value): StaffEdge | null => {
  if (!value.node) return null;
  return { role: value.role ?? "", node: value.node };
});
