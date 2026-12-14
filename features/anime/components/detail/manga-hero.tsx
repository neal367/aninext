import { notFound } from "next/navigation";

import { SourceErrorPanel } from "@/components/ui/source-error";
import { getMangaPageBatch } from "@/features/anime/anime-queries";
import { getPrimaryAuthors } from "@/features/anime/lib/manga";
import { safeRead } from "@/features/anime/lib/safe-read";

import { AnimeHeroSkeleton } from "./anime-hero";
import { MediaHero } from "./media-hero";

export async function MangaHeroSection({ id }: { id: number | null }) {
  if (id === null) notFound();

  const result = await safeRead(() => getMangaPageBatch(id));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  if (!result.data.media) notFound();

  const authors = getPrimaryAuthors(result.data.staff);

  return <MediaHero media={result.data.media} kind="manga" authors={authors} />;
}

export function MangaHeroSkeleton() {
  return <AnimeHeroSkeleton />;
}
