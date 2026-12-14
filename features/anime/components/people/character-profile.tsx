import { notFound } from "next/navigation";

import { JsonLd } from "@/components/ui/json-ld";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getCharacterProfile } from "@/features/anime/anime-queries";
import { formatCount, formatFuzzyDate, formatHeight } from "@/features/anime/lib/entity-format";
import { characterJsonLd } from "@/features/anime/lib/json-ld";
import { stripHtml } from "@/features/anime/lib/media-helpers";
import { safeRead } from "@/features/anime/lib/safe-read";

import { EntityHero, EntityProfileSkeleton, EntityWorks } from "./entity-profile";

import type { CharacterProfile as CharacterProfileData } from "@/features/anime/types/anime";

export async function CharacterProfileSection({ id }: { id: number | null }) {
  if (id === null) notFound();

  const result = await safeRead(() => getCharacterProfile(id));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  if (!result.data) notFound();

  return <CharacterProfile character={result.data} />;
}

export function CharacterProfile({ character }: { character: CharacterProfileData }) {
  const description = stripHtml(character.description);
  const born = formatFuzzyDate(character.dateOfBirth);
  const favourites = formatCount(character.favourites);

  const facts = [
    character.gender ? { label: "Gender", value: character.gender } : null,
    born ? { label: "Born", value: born } : null,
    character.age ? { label: "Age", value: character.age } : null,
    formatHeight(character.height)
      ? { label: "Height", value: formatHeight(character.height) }
      : null,
    character.bloodType ? { label: "Blood type", value: character.bloodType } : null,
    favourites ? { label: "Favourites", value: favourites } : null,
  ].filter((fact): fact is { label: string; value: string } => fact !== null);

  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <JsonLd data={characterJsonLd(character)} />
      <EntityHero
        kind="Character"
        name={character.name.full}
        nativeName={character.name.native}
        alternativeNames={character.name.alternative}
        image={character.image.large ?? character.image.medium}
        description={description}
        facts={facts}
        siteUrl={character.siteUrl}
        transitionName={`character-image-${character.id}`}
      />

      <div className="mt-12">
        <EntityWorks
          columns
          title="Appearances"
          items={character.appearances}
          meta={(edge) => {
            const japanese = edge.voiceActors[0];
            const english = edge.voiceActorsEnglish[0];
            const voice = japanese ?? english;
            return [
              edge.characterRole,
              voice
                ? japanese
                  ? `voiced by ${voice.name.full}`
                  : `voiced by ${voice.name.full} (English)`
                : undefined,
            ]
              .filter(Boolean)
              .join(" · ");
          }}
        />
      </div>
    </div>
  );
}

export function CharacterProfileSkeleton() {
  return <EntityProfileSkeleton />;
}
