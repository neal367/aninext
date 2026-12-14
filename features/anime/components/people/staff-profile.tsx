import { notFound } from "next/navigation";

import { JsonLd } from "@/components/ui/json-ld";
import { SourceErrorPanel } from "@/components/ui/source-error";
import { getStaffProfile } from "@/features/anime/anime-queries";
import {
  formatCount,
  formatFuzzyDate,
  formatHeight,
  formatYearsActive,
} from "@/features/anime/lib/entity-format";
import { staffJsonLd } from "@/features/anime/lib/json-ld";
import { stripHtml } from "@/features/anime/lib/media-helpers";
import { safeRead } from "@/features/anime/lib/safe-read";

import { EntityHero, EntityProfileSkeleton, EntityWorks } from "./entity-profile";

import type { StaffProfile as StaffProfileData } from "@/features/anime/types/anime";

export async function StaffProfileSection({ id }: { id: number | null }) {
  if (id === null) notFound();

  const result = await safeRead(() => getStaffProfile(id));
  if ("error" in result) return <SourceErrorPanel info={result.error} />;
  if (!result.data) notFound();

  return <StaffProfile staff={result.data} />;
}

export function StaffProfile({ staff }: { staff: StaffProfileData }) {
  const description = stripHtml(staff.description);
  const born = formatFuzzyDate(staff.dateOfBirth);
  const active = formatYearsActive(staff.yearsActive);
  const favourites = formatCount(staff.favourites);

  const facts = [
    staff.language ? { label: "Language", value: staff.language } : null,
    staff.primaryOccupations?.length
      ? { label: "Roles", value: staff.primaryOccupations.join(", ") }
      : null,
    born ? { label: "Born", value: born } : null,
    staff.age !== undefined ? { label: "Age", value: String(staff.age) } : null,
    staff.homeTown ? { label: "Hometown", value: staff.homeTown } : null,
    formatHeight(staff.height) ? { label: "Height", value: formatHeight(staff.height) } : null,
    staff.bloodType ? { label: "Blood type", value: staff.bloodType } : null,
    active ? { label: "Active", value: active } : null,
    favourites ? { label: "Favourites", value: favourites } : null,
  ].filter((fact): fact is { label: string; value: string } => fact !== null);

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 pb-16 pt-8 sm:px-7 sm:pt-10 lg:px-10">
      <JsonLd data={staffJsonLd(staff)} />
      <EntityHero
        kind="Staff"
        name={staff.name.full}
        nativeName={staff.name.native}
        image={staff.image.large ?? staff.image.medium}
        description={description}
        facts={facts}
        siteUrl={staff.siteUrl}
      />

      <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-2">
        <EntityWorks
          title="Production roles"
          items={staff.staffMedia}
          meta={(edge) => edge.staffRole}
        />
        <EntityWorks
          title="Voice roles"
          items={staff.characterMedia}
          meta={(edge) => {
            const names = edge.characters.map((character) => character.name.full).join(", ");
            return names ? `as ${names}` : undefined;
          }}
        />
      </div>
    </div>
  );
}

export function StaffProfileSkeleton() {
  return <EntityProfileSkeleton />;
}
