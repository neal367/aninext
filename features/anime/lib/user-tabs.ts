import type { Metadata } from "next";

export const USER_TABS = ["activity", "favourites"] as const;

export type UserTab = (typeof USER_TABS)[number];

export function parseUserTab(value: string): UserTab | null {
  return (USER_TABS as readonly string[]).includes(value) ? (value as UserTab) : null;
}

export function userTabMetadata(name: string, tab: UserTab): Metadata {
  const canonical = `/user/${encodeURIComponent(name)}/${tab}`;
  if (tab === "activity") {
    return {
      title: `${name} activity`,
      description: `Recent public posts and list updates by ${name}.`,
      alternates: { canonical },
      robots: { index: false, follow: true },
    };
  }
  return {
    title: `${name} favourites`,
    description: `Favourite anime, manga, characters, staff, and studios of ${name}.`,
    alternates: { canonical },
  };
}
