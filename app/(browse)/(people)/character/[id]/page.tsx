import { notFound } from "next/navigation";

import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { getCharacterMetadata } from "@/features/anime/anime-metadata";
import {
  CharacterProfileSection,
  CharacterProfileSkeleton,
} from "@/features/anime/components/people/character-profile";
import { parseEntityId } from "@/features/anime/lib/entity";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/character/[id]">, "params">): Promise<Metadata> {
  const { id } = await params;
  const characterId = parseEntityId(id);
  if (characterId === null) notFound();
  return getCharacterMetadata(characterId);
}

export default function CharacterPage({ params }: PageProps<"/character/[id]">) {
  return (
    <PageTransition>
      <ErrorBoundary title="Character profile failed to load">
        <RevealSuspense fallback={<CharacterProfileSkeleton />}>
          {params.then(({ id }) => (
            <CharacterProfileSection id={parseEntityId(id)} />
          ))}
        </RevealSuspense>
      </ErrorBoundary>
    </PageTransition>
  );
}
