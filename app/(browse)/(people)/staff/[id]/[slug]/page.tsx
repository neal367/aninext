import { notFound } from "next/navigation";

import { PageTransition, RevealSuspense } from "@/components/ui/crossfade";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { getStaffMetadata } from "@/features/anime/anime-metadata";
import {
  StaffProfileSection,
  StaffProfileSkeleton,
} from "@/features/anime/components/people/staff-profile";
import { parseEntityId } from "@/features/anime/lib/entity";

import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: Pick<PageProps<"/staff/[id]/[slug]">, "params">): Promise<Metadata> {
  const { id } = await params;
  const staffId = parseEntityId(id);
  if (staffId === null) notFound();
  return getStaffMetadata(staffId);
}

export default function StaffSlugPage({ params }: PageProps<"/staff/[id]/[slug]">) {
  return (
    <PageTransition>
      <ErrorBoundary title="Staff profile failed to load">
        <RevealSuspense fallback={<StaffProfileSkeleton />}>
          {params.then(({ id }) => (
            <StaffProfileSection id={parseEntityId(id)} />
          ))}
        </RevealSuspense>
      </ErrorBoundary>
    </PageTransition>
  );
}
