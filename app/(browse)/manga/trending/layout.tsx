import { BrowsePageShell } from "@/features/anime/components/browse/browse-page-shell";

export default function MangaCollectionLayout({ children }: { children: React.ReactNode }) {
  return (
    <BrowsePageShell collection="trending" mediaType="MANGA">
      {children}
    </BrowsePageShell>
  );
}
