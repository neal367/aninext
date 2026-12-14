export type PaletteKind = "anime" | "manga" | "character" | "staff" | "studio" | "user";

export interface PaletteItem {
  id: string;
  kind: PaletteKind;
  title: string;
  subtitle?: string | undefined;
  image?: string | undefined;
  href: string;
}

export type PaletteSearchResult = { ok: true; items: PaletteItem[] } | { ok: false };
