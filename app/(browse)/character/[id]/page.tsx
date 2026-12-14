import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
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
  return characterId === null ? {} : getCharacterMetadata(characterId);
}

export default function CharacterPage({ params }: PageProps<"/character/[id]">) {
  return (
    <ErrorBoundary title="Character profile failed to load">
      <Suspense fallback={<CharacterProfileSkeleton />}>
        {params.then(({ id }) => (
          <PageTransition>
            <CharacterProfileSection id={parseEntityId(id)} />
          </PageTransition>
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
