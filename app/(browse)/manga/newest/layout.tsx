import { BrowsePageShell } from "@/features/anime/components/browse/browse-page-shell";

export default function MangaCollectionLayout({ children }: { children: React.ReactNode }) {
  return (
    <BrowsePageShell collection="newest" mediaType="MANGA">
      {children}
    </BrowsePageShell>
  );
}
