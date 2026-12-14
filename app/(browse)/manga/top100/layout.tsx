import { BrowsePageShell } from "@/features/anime/components/browse/browse-page-shell";

export default function MangaCollectionLayout({ children }: { children: React.ReactNode }) {
  return (
    <BrowsePageShell collection="top100" mediaType="MANGA">
      {children}
    </BrowsePageShell>
  );
}
