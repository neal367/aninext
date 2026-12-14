export const FORMAT_LABELS: Record<string, string> = {
  TV: "TV",
  TV_SHORT: "TV Short",
  MOVIE: "Movie",
  SPECIAL: "Special",
  OVA: "OVA",
  ONA: "ONA",
  MUSIC: "Music",
  MANGA: "Manga",
  NOVEL: "Novel",
  ONE_SHOT: "One-shot",
};

export const STATUS_LABELS: Record<string, string> = {
  FINISHED: "Finished",
  RELEASING: "Airing",
  NOT_YET_RELEASED: "Not yet released",
  CANCELLED: "Cancelled",
  HIATUS: "Hiatus",
};

export const SOURCE_LABELS: Record<string, string> = {
  ORIGINAL: "Original",
  MANGA: "Manga",
  LIGHT_NOVEL: "Light novel",
  VISUAL_NOVEL: "Visual novel",
  VIDEO_GAME: "Video game",
  NOVEL: "Novel",
  WEB_NOVEL: "Web novel",
  OTHER: "Other",
  DOUJINSHI: "Doujinshi",
  ANIME: "Anime",
  LIVE_ACTION: "Live action",
  GAME: "Game",
  COMIC: "Comic",
  MULTIMEDIA_PROJECT: "Multimedia project",
  PICTURE_BOOK: "Picture book",
};

export const COUNTRY_LABELS: Record<string, string> = {
  JP: "Japan",
  KR: "South Korea",
  CN: "China",
  TW: "Taiwan",
};

export function formatFormat(format: string): string {
  return FORMAT_LABELS[format] ?? format;
}

export function formatStatus(status: string, type?: "ANIME" | "MANGA"): string {
  if (type === "MANGA") {
    if (status === "RELEASING") return "Publishing";
    if (status === "FINISHED") return "Finished";
  }
  return STATUS_LABELS[status] ?? status;
}

export function formatSource(source: string): string {
  return SOURCE_LABELS[source] ?? source;
}

export function formatCountry(country: string): string {
  return COUNTRY_LABELS[country] ?? country;
}

export function formatFilterValue(value: string): string {
  return FORMAT_LABELS[value] ?? STATUS_LABELS[value] ?? value;
}

export const STAFF_LANGUAGE_LABELS: Record<string, string> = {
  JAPANESE: "Japanese",
  ENGLISH: "English",
  KOREAN: "Korean",
  ITALIAN: "Italian",
  SPANISH: "Spanish",
  PORTUGUESE: "Portuguese",
  FRENCH: "French",
  GERMAN: "German",
  HEBREW: "Hebrew",
  HUNGARIAN: "Hungarian",
};

export function formatStaffLanguage(language: string): string {
  return STAFF_LANGUAGE_LABELS[language] ?? language;
}
