import "server-only";

/**
 * Public barrel for all AniList reads. Implementations live in `./queries/`
 * split by domain (browse, detail, search, community, home, people, user,
 * airing) over `./queries/shared` fragments — this file only re-exports so
 * existing import paths stay stable.
 */
export * from "./queries/airing";
export * from "./queries/browse";
export * from "./queries/browse-community";
export * from "./queries/browse-landings";
export * from "./queries/community";
export * from "./queries/detail";
export * from "./queries/detail-franchise";
export * from "./queries/home";
export * from "./queries/people";
export * from "./queries/search";
export * from "./queries/user";
