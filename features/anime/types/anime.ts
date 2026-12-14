/**
 * Public barrel for domain types. Definitions live in `./media`, `./people`,
 * `./user`, `./community`, and `./browse` (dependency order: media →
 * people → user → community → browse) — this file only re-exports so
 * existing import paths stay stable.
 */
export * from "./browse";
export * from "./community";
export * from "./media";
export * from "./people";
export * from "./user";
