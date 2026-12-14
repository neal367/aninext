import { Suspense } from "react";

import { PageTransition } from "@/components/ui/crossfade";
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
}: Pick<PageProps<"/staff/[id]">, "params">): Promise<Metadata> {
  const { id } = await params;
  const staffId = parseEntityId(id);
  return staffId === null ? {} : getStaffMetadata(staffId);
}

export default function StaffPage({ params }: PageProps<"/staff/[id]">) {
  return (
    <ErrorBoundary title="Staff profile failed to load">
      <Suspense fallback={<StaffProfileSkeleton />}>
        {params.then(({ id }) => (
          <PageTransition>
            <StaffProfileSection id={parseEntityId(id)} />
          </PageTransition>
        ))}
      </Suspense>
    </ErrorBoundary>
  );
}
